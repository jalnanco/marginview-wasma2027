import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSensitivityMatrix,
  calculateFundingPlan,
  calculateUnitEconomics,
  formatKRWCompact,
} from './calculator.ts';
import type { BusinessInputs, RewardTier } from './types.ts';

const baseInputs: BusinessInputs = {
  name: '테스트 상품',
  category: 'funding',
  channelLabel: '와디즈',
  unitPrice: 50000,
  discountPct: 0,
  cogs: 10000,
  cogsVatable: true,
  packaging: 2000,
  shippingPerUnit: 3000,
  platformFeePct: 10,
  pgFeePct: 0,
  adSpendPct: 10,
  returnRatePct: 0,
  taxMode: 'general',
  incomeTaxReservePct: 15,
  monthlyFixedCost: 2000000,
  monthlyTargetUnits: 200,
  monthlyTargetProfit: 3000000,
};

test('calculateUnitEconomics computes VAT, contribution margin, and BEP accurately', () => {
  const res = calculateUnitEconomics(baseInputs);
  assert.equal(res.effectivePrice, 50000);
  // Output VAT: 50000 * 10/110 = 4545.4545...
  // Vatable purchases: 10000 + 2000 + 3000 + 5000 + 0 + 5000 = 25000
  // Input VAT: 25000 * 10/110 = 2272.7272...
  // Net VAT: 25000 * 10/110 = 2272.7272...
  assert.ok(Math.abs(res.netVat - 25000 * (10 / 110)) < 0.01);
  // Contribution before tax = 50000 - 25000 - 2272.7272 = 22727.2727...
  const expectedCm = 25000 - 25000 * (10 / 110);
  assert.ok(Math.abs(res.contributionBeforeTax - expectedCm) < 0.01);
  assert.equal(res.bepUnits, Math.ceil(2000000 / expectedCm));
  assert.equal(res.bepUnits, 88); // 2,000,000 / (250,000 / 11) = 88 exactly
  assert.ok(res.monthlyNetProfit > 0);
  assert.ok(res.healthScore >= 0 && res.healthScore <= 100);
});

test('exempt tax mode sets VAT to zero', () => {
  const res = calculateUnitEconomics({ ...baseInputs, taxMode: 'exempt' });
  assert.equal(res.netVat, 0);
  assert.equal(res.contributionBeforeTax, 25000);
  assert.equal(res.bepUnits, 80); // 2,000,000 / 25,000 = 80
});

test('negative contribution margin yields null BEP and risk issue', () => {
  const res = calculateUnitEconomics({
    ...baseInputs,
    discountPct: 60,
    adSpendPct: 35,
  });
  assert.ok(res.contributionBeforeTax < 0);
  assert.equal(res.bepUnits, null);
  assert.equal(res.targetProfitUnits, null);
  assert.equal(res.issues[0]?.severity, 'risk');
});

test('funding plan calculates bundle discounts and total weighted profit', () => {
  const tiers: RewardTier[] = [
    { id: 't1', label: '단품', packUnits: 1, discountPct: 20, extraGiftCost: 0, mixPct: 50 },
    { id: 't2', label: '더블', packUnits: 2, discountPct: 30, extraGiftCost: 1000, mixPct: 50, shippingOverride: 3500 },
  ];
  const plan = calculateFundingPlan(baseInputs, tiers, 10_000_000);
  assert.equal(plan.tiers.length, 2);
  assert.equal(plan.tiers[0].tierPrice, 40000);
  assert.equal(plan.tiers[1].tierPrice, 70000);
  assert.ok(plan.totalEstimatedOrders > 0);
  assert.ok(plan.totalEstimatedRevenue >= 9_000_000);
  assert.ok(plan.weightedOrderPrice > 40000 && plan.weightedOrderPrice < 70000);
});

test('sensitivity matrix produces 5x4 grid and compact KRW formatting', () => {
  const matrix = buildSensitivityMatrix(baseInputs);
  assert.equal(matrix.rows.length, 5);
  assert.equal(matrix.rows[0].cells.length, 4);
  assert.equal(formatKRWCompact(125_000_000), '1.25억');
  assert.equal(formatKRWCompact(3_500_000), '350만');
  assert.equal(formatKRWCompact(42_000), '4.2만');
});
