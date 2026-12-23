import type {
  BusinessInputs,
  FundingPlanResult,
  HealthIssue,
  RewardTier,
  TierResult,
  UnitCalculation,
} from './types';

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function safeNonNeg(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function formatKRW(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Math.round(value);
  return `${rounded.toLocaleString('ko-KR')}원`;
}

export function formatKRWCompact(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 100_000_000) {
    return `${sign}${(abs / 100_000_000).toFixed(2).replace(/\.?0+$/, '')}억`;
  }
  if (abs >= 10_000) {
    const man = abs / 10_000;
    return `${sign}${man >= 100 ? Math.round(man).toLocaleString('ko-KR') : man.toFixed(1).replace(/\.0$/, '')}만`;
  }
  return `${sign}${Math.round(abs).toLocaleString('ko-KR')}원`;
}

export function formatPct(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)}%`;
}

export function calculateUnitEconomics(raw: BusinessInputs): UnitCalculation {
  const unitPrice = safeNonNeg(raw.unitPrice);
  const discountPct = clamp(safeNonNeg(raw.discountPct), 0, 80);
  const cogs = safeNonNeg(raw.cogs);
  const packaging = safeNonNeg(raw.packaging);
  const shippingPerUnit = safeNonNeg(raw.shippingPerUnit);
  const platformFeePct = clamp(safeNonNeg(raw.platformFeePct), 0, 60);
  const pgFeePct = clamp(safeNonNeg(raw.pgFeePct), 0, 20);
  const adSpendPct = clamp(safeNonNeg(raw.adSpendPct), 0, 80);
  const returnRatePct = clamp(safeNonNeg(raw.returnRatePct), 0, 50);
  const incomeTaxReservePct = clamp(safeNonNeg(raw.incomeTaxReservePct), 0, 50);
  const monthlyFixedCost = safeNonNeg(raw.monthlyFixedCost);
  const monthlyTargetUnits = Math.max(1, Math.round(safeNonNeg(raw.monthlyTargetUnits)));
  const monthlyTargetProfit = safeNonNeg(raw.monthlyTargetProfit);

  const effectivePrice = unitPrice * (1 - discountPct / 100);
  const discountAmount = unitPrice - effectivePrice;

  const platformFee = effectivePrice * (platformFeePct / 100);
  const pgFee = effectivePrice * (pgFeePct / 100);
  const adSpend = effectivePrice * (adSpendPct / 100);
  const returnReserve = effectivePrice * (returnRatePct / 100);

  // VAT 계산 (간편 실무 기준)
  let outputVat = 0;
  let inputVat = 0;
  let netVat = 0;
  if (raw.taxMode === 'general') {
    outputVat = effectivePrice * (10 / 110);
    const vatablePurchases =
      (raw.cogsVatable ? cogs : 0) +
      packaging +
      shippingPerUnit +
      platformFee +
      pgFee +
      adSpend;
    inputVat = vatablePurchases * (10 / 110);
    netVat = Math.max(0, outputVat - inputVat);
  } else if (raw.taxMode === 'simplified') {
    // 간이과세 소매·음식업 실효 납부율 개산치 (~1.5%)
    netVat = effectivePrice * 0.015;
    outputVat = netVat;
  }

  const variableCostExTax =
    cogs + packaging + shippingPerUnit + platformFee + pgFee + adSpend + returnReserve;
  const totalVariableDeductions = variableCostExTax + netVat;
  const contributionBeforeTax = effectivePrice - totalVariableDeductions;
  const contributionMarginPct =
    effectivePrice > 0 ? (contributionBeforeTax / effectivePrice) * 100 : 0;

  const fixedCostPerUnit = monthlyFixedCost / monthlyTargetUnits;
  const operatingProfitPerUnit = contributionBeforeTax - fixedCostPerUnit;
  const incomeTaxReservePerUnit =
    operatingProfitPerUnit > 0 ? operatingProfitPerUnit * (incomeTaxReservePct / 100) : 0;
  const unitNetProfitAfterFixed = operatingProfitPerUnit - incomeTaxReservePerUnit;
  const unitNetMarginPct =
    effectivePrice > 0 ? (unitNetProfitAfterFixed / effectivePrice) * 100 : 0;

  // 손익분기 ROAS: 광고비 제외 공헌이익이 0이 되는 광고 비중의 역수
  const contributionExAd = contributionBeforeTax + adSpend;
  const roasBreakEven =
    effectivePrice > 0 && contributionExAd > 0
      ? (effectivePrice / contributionExAd) * 100
      : null;
  const currentRoas = adSpendPct > 0 ? (100 / adSpendPct) * 100 : null;

  // 손익분기점 (BEP, 세전 영업이익 0원 기준)
  const bepUnits =
    contributionBeforeTax > 0 ? Math.ceil(monthlyFixedCost / contributionBeforeTax) : null;
  const bepRevenue = bepUnits !== null ? bepUnits * effectivePrice : null;

  // 안전마진율 (%)
  const marginOfSafetyPct =
    bepUnits !== null && monthlyTargetUnits > 0
      ? ((monthlyTargetUnits - bepUnits) / monthlyTargetUnits) * 100
      : null;

  // 목표 순이익 달성 수량
  const neededPreTaxProfit =
    incomeTaxReservePct < 100
      ? monthlyTargetProfit / (1 - incomeTaxReservePct / 100)
      : Number.POSITIVE_INFINITY;
  const targetProfitUnits =
    contributionBeforeTax > 0 && Number.isFinite(neededPreTaxProfit)
      ? Math.ceil((monthlyFixedCost + neededPreTaxProfit) / contributionBeforeTax)
      : null;

  // 월간 손익
  const monthlyRevenue = effectivePrice * monthlyTargetUnits;
  const monthlyVariableTotal = totalVariableDeductions * monthlyTargetUnits;
  const monthlyContributionTotal = contributionBeforeTax * monthlyTargetUnits;
  const monthlyOperatingProfit = monthlyContributionTotal - monthlyFixedCost;
  const monthlyIncomeTax =
    monthlyOperatingProfit > 0 ? monthlyOperatingProfit * (incomeTaxReservePct / 100) : 0;
  const monthlyNetProfit = monthlyOperatingProfit - monthlyIncomeTax;
  const monthlyNetVat = netVat * monthlyTargetUnits;

  const monthlyTotalSpend = monthlyVariableTotal + monthlyFixedCost;
  const monthlyReturnOnCostPct =
    monthlyTotalSpend > 0 ? (monthlyNetProfit / monthlyTotalSpend) * 100 : null;

  // 워터폴 항목 (실판매가 100% 기준)
  const pct = (amount: number) => (effectivePrice > 0 ? (amount / effectivePrice) * 100 : 0);
  const breakdown = [
    {
      key: 'cogs',
      label: '제품·서비스 원가',
      amount: cogs,
      pctOfEffectivePrice: pct(cogs),
      color: '#4F5D75',
    },
    {
      key: 'logistics',
      label: '포장·배송비',
      amount: packaging + shippingPerUnit,
      pctOfEffectivePrice: pct(packaging + shippingPerUnit),
      color: '#7A6C5D',
    },
    {
      key: 'fees',
      label: '플랫폼·PG 수수료',
      amount: platformFee + pgFee,
      pctOfEffectivePrice: pct(platformFee + pgFee),
      color: '#C76D3A',
    },
    {
      key: 'ad',
      label: '광고·마케팅비',
      amount: adSpend,
      pctOfEffectivePrice: pct(adSpend),
      color: '#D4552B',
    },
    {
      key: 'return',
      label: '반품·예비비',
      amount: returnReserve,
      pctOfEffectivePrice: pct(returnReserve),
      color: '#B57B4C',
    },
    {
      key: 'vat',
      label: raw.taxMode === 'exempt' ? '부가세 (면세)' : '부가세 순납부액',
      amount: netVat,
      pctOfEffectivePrice: pct(netVat),
      color: '#B8860B',
    },
    {
      key: 'profit',
      label: '건당 공헌이익 (세전)',
      amount: contributionBeforeTax,
      pctOfEffectivePrice: pct(contributionBeforeTax),
      color: contributionBeforeTax >= 0 ? '#0F6B5B' : '#B42318',
    },
  ];

  // 100점 사업성 건강 점수 산출
  const marginScore = clamp((contributionMarginPct / 42) * 30, 0, 30);
  const bepScore =
    bepUnits === null
      ? 0
      : clamp(((monthlyTargetUnits / Math.max(1, bepUnits)) / 1.8) * 25, 0, 25);
  const feeAdPct = platformFeePct + pgFeePct + adSpendPct;
  const feeScore = clamp(((42 - feeAdPct) / 24) * 20, 0, 20);
  const leakagePct = discountPct + returnRatePct;
  const resilienceScore = clamp(((32 - leakagePct) / 20) * 15, 0, 15);
  const mosScore =
    marginOfSafetyPct === null ? 0 : clamp((marginOfSafetyPct / 40) * 10, 0, 10);

  const healthScore = Math.round(
    clamp(marginScore + bepScore + feeScore + resilienceScore + mosScore, 0, 100),
  );
  const healthGrade: UnitCalculation['healthGrade'] =
    healthScore >= 85 ? 'S' : healthScore >= 72 ? 'A' : healthScore >= 58 ? 'B' : healthScore >= 42 ? 'C' : 'D';

  // 핵심 누수 진단 & 원클릭 처방전
  const issues: HealthIssue[] = [];

  if (contributionBeforeTax <= 0) {
    issues.push({
      id: 'negative-cm',
      severity: 'risk',
      title: '팔수록 적자 나는 단위 경제성입니다',
      detail: `건당 공헌이익이 ${formatKRW(contributionBeforeTax)}입니다. 정가 인상, 할인율 축소, 또는 광고비 조정이 즉시 필요합니다.`,
      actionLabel: '할인율 5%p 축소 적용',
      monthlyImpact: effectivePrice * 0.05 * monthlyTargetUnits,
      patch: { discountPct: Math.max(0, discountPct - 5) },
    });
  } else if (contributionMarginPct < 22) {
    issues.push({
      id: 'low-margin',
      severity: 'warn',
      title: '공헌이익률이 22% 미만으로 얇습니다',
      detail: `현재 ${formatPct(contributionMarginPct)}. 광고 단가 상승이나 반품이 늘면 곧바로 적자 전환 위험이 있습니다.`,
      actionLabel: '가격 +10% 시뮬레이션',
      monthlyImpact: effectivePrice * 0.1 * monthlyTargetUnits * (1 - (platformFeePct + pgFeePct + adSpendPct + returnRatePct) / 100),
      patch: { unitPrice: Math.round((unitPrice * 1.1) / 100) * 100 },
    });
  } else {
    issues.push({
      id: 'healthy-margin',
      severity: 'good',
      title: '탄탄한 단위 공헌이익을 확보했습니다',
      detail: `실판매가 대비 ${formatPct(contributionMarginPct)} (${formatKRW(contributionBeforeTax)}/건)가 고정비 회수와 순익으로 남습니다.`,
      actionLabel: '마진 방어 양호',
      monthlyImpact: 0,
    });
  }

  if (adSpendPct >= 15) {
    const newAd = Math.max(5, adSpendPct - 4);
    const saved = effectivePrice * ((adSpendPct - newAd) / 100) * monthlyTargetUnits;
    issues.push({
      id: 'high-ad',
      severity: adSpendPct >= 22 ? 'risk' : 'warn',
      title: `광고비 비중 ${formatPct(adSpendPct, 0)} (ROAS ${currentRoas ? Math.round(currentRoas) : 0}%)`,
      detail: `매출 대비 광고비가 높습니다. 오가닉 콘텐츠·재구매 유입으로 4%p만 줄여도 월 이익이 크게 개선됩니다.`,
      actionLabel: `광고비 ${newAd.toFixed(0)}%로 개선`,
      monthlyImpact: saved,
      patch: { adSpendPct: newAd },
    });
  }

  if (shippingPerUnit + packaging >= 4000) {
    const targetShip = Math.max(0, shippingPerUnit - 700);
    const saved = (shippingPerUnit - targetShip) * monthlyTargetUnits;
    issues.push({
      id: 'shipping-leak',
      severity: 'warn',
      title: '물류·포장비 절감 여지가 있습니다',
      detail: `건당 합계 ${formatKRW(packaging + shippingPerUnit)} 지출 중입니다. 택배 단가 협의나 묶음 배송으로 개선할 수 있습니다.`,
      actionLabel: '배송비 700원 절감 적용',
      monthlyImpact: saved,
      patch: { shippingPerUnit: targetShip },
    });
  }

  if (discountPct >= 20) {
    const nextDisc = Math.max(0, discountPct - 5);
    const added = unitPrice * 0.05 * (1 - (platformFeePct + pgFeePct + adSpendPct + returnRatePct) / 100) * monthlyTargetUnits;
    issues.push({
      id: 'discount-leak',
      severity: discountPct >= 30 ? 'risk' : 'warn',
      title: `과도한 할인율(${formatPct(discountPct, 0)})이 수익을 잠식합니다`,
      detail: `단가 할인은 100% 이익에서 먼저 차감됩니다. 사은품·번들 구성으로 체감 혜택은 유지하고 할인율을 낮추는 것이 유리합니다.`,
      actionLabel: `할인율 ${nextDisc.toFixed(0)}%로 조정`,
      monthlyImpact: added,
      patch: { discountPct: nextDisc },
    });
  }

  if (bepUnits !== null && monthlyTargetUnits < bepUnits) {
    issues.push({
      id: 'below-bep',
      severity: 'risk',
      title: `목표 수량이 손익분기점(${bepUnits.toLocaleString('ko-KR')}건)에 못 미칩니다`,
      detail: `현재 계획대로 판매 시 월 ${formatKRW(Math.abs(monthlyOperatingProfit))} 영업 적자가 예상됩니다. 목표 수량 또는 고정비 조정이 필요합니다.`,
      actionLabel: '목표 수량을 BEP+15%로 설정',
      monthlyImpact: Math.abs(monthlyOperatingProfit) + Math.ceil(bepUnits * 0.15) * contributionBeforeTax,
      patch: { monthlyTargetUnits: Math.ceil(bepUnits * 1.15) },
    });
  }

  return {
    effectivePrice,
    discountAmount,
    platformFee,
    pgFee,
    adSpend,
    returnReserve,
    outputVat,
    inputVat,
    netVat,
    variableCostExTax,
    totalVariableDeductions,
    contributionBeforeTax,
    contributionMarginPct,
    fixedCostPerUnit,
    operatingProfitPerUnit,
    incomeTaxReservePerUnit,
    unitNetProfitAfterFixed,
    unitNetMarginPct,
    roasBreakEven,
    currentRoas,
    bepUnits,
    bepRevenue,
    marginOfSafetyPct,
    targetProfitUnits,
    monthlyRevenue,
    monthlyVariableTotal,
    monthlyContributionTotal,
    monthlyOperatingProfit,
    monthlyIncomeTax,
    monthlyNetProfit,
    monthlyNetVat,
    monthlyReturnOnCostPct,
    healthScore,
    healthGrade,
    breakdown,
    issues: issues.slice(0, 4),
  };
}

export function calculateFundingPlan(
  inputs: BusinessInputs,
  tiers: RewardTier[],
  goalAmount: number,
): FundingPlanResult {
  const safeGoal = Math.max(100_000, safeNonNeg(goalAmount));
  const totalMixPct = tiers.reduce((sum, t) => sum + safeNonNeg(t.mixPct), 0);
  const normBase = totalMixPct > 0 ? totalMixPct : 100;

  // 가중 평균 주문 단가 먼저 계산해 목표 펀딩 달성 예상 건수 추정
  const weightedOrderPriceRaw = tiers.reduce((sum, t) => {
    const bundleListPrice = safeNonNeg(inputs.unitPrice) * Math.max(1, Math.round(t.packUnits));
    const tierPrice = bundleListPrice * (1 - clamp(t.discountPct, 0, 80) / 100);
    return sum + tierPrice * (safeNonNeg(t.mixPct) / normBase);
  }, 0);

  const estimatedTotalOrders =
    weightedOrderPriceRaw > 0 ? Math.ceil(safeGoal / weightedOrderPriceRaw) : 0;

  const tierResults: TierResult[] = tiers.map((t) => {
    const packUnits = Math.max(1, Math.round(t.packUnits));
    const bundleListPrice = safeNonNeg(inputs.unitPrice) * packUnits;
    const tierPrice = bundleListPrice * (1 - clamp(t.discountPct, 0, 80) / 100);
    const platformAndPgFee = tierPrice * ((inputs.platformFeePct + inputs.pgFeePct) / 100);
    const adSpend = tierPrice * (inputs.adSpendPct / 100);
    const returnReserve = tierPrice * (inputs.returnRatePct / 100);
    const productionAndPackCost =
      (safeNonNeg(inputs.cogs) + safeNonNeg(inputs.packaging)) * packUnits + safeNonNeg(t.extraGiftCost);
    const shippingCost =
      t.shippingOverride !== undefined ? safeNonNeg(t.shippingOverride) : safeNonNeg(inputs.shippingPerUnit);

    let netVat = 0;
    if (inputs.taxMode === 'general') {
      const outputVat = tierPrice * (10 / 110);
      const vatableCost =
        (inputs.cogsVatable ? safeNonNeg(inputs.cogs) * packUnits : 0) +
        safeNonNeg(inputs.packaging) * packUnits +
        safeNonNeg(t.extraGiftCost) +
        shippingCost +
        platformAndPgFee +
        adSpend;
      netVat = Math.max(0, outputVat - vatableCost * (10 / 110));
    } else if (inputs.taxMode === 'simplified') {
      netVat = tierPrice * 0.015;
    }

    const contributionBeforeTax =
      tierPrice - platformAndPgFee - adSpend - returnReserve - productionAndPackCost - shippingCost - netVat;
    const contributionMarginPct = tierPrice > 0 ? (contributionBeforeTax / tierPrice) * 100 : 0;

    const share = safeNonNeg(t.mixPct) / normBase;
    const estimatedOrders = Math.round(estimatedTotalOrders * share);
    const estimatedRevenue = estimatedOrders * tierPrice;
    const estimatedProfitBeforeFixed = estimatedOrders * contributionBeforeTax;

    return {
      ...t,
      packUnits,
      bundleListPrice,
      tierPrice,
      unitNetVat: netVat,
      platformAndPgFee,
      adSpend,
      returnReserve,
      productionAndPackCost,
      shippingCost,
      contributionBeforeTax,
      contributionMarginPct,
      estimatedOrders,
      estimatedRevenue,
      estimatedProfitBeforeFixed,
    };
  });

  const actualTotalOrders = tierResults.reduce((s, r) => s + r.estimatedOrders, 0);
  const totalEstimatedRevenue = tierResults.reduce((s, r) => s + r.estimatedRevenue, 0);
  const totalContributionBeforeFixed = tierResults.reduce(
    (s, r) => s + r.estimatedProfitBeforeFixed,
    0,
  );
  const weightedContributionPerOrder =
    actualTotalOrders > 0 ? totalContributionBeforeFixed / actualTotalOrders : 0;
  const weightedOrderPrice =
    actualTotalOrders > 0 ? totalEstimatedRevenue / actualTotalOrders : weightedOrderPriceRaw;

  const preTax = totalContributionBeforeFixed - safeNonNeg(inputs.monthlyFixedCost);
  const tax = preTax > 0 ? preTax * (clamp(inputs.incomeTaxReservePct, 0, 50) / 100) : 0;
  const estimatedNetProfit = preTax - tax;

  const bepGoalOrders =
    weightedContributionPerOrder > 0
      ? Math.ceil(safeNonNeg(inputs.monthlyFixedCost) / weightedContributionPerOrder)
      : null;

  return {
    goalAmount: safeGoal,
    tiers: tierResults,
    weightedOrderPrice,
    weightedContributionPerOrder,
    totalEstimatedOrders: actualTotalOrders,
    totalEstimatedRevenue,
    totalContributionBeforeFixed,
    estimatedNetProfit,
    totalMixPct,
    bepGoalOrders,
    targetAchievementPct: safeGoal > 0 ? (totalEstimatedRevenue / safeGoal) * 100 : 0,
  };
}

export interface SensitivityMatrix {
  priceDeltas: number[]; // e.g., [-10, 0, 10, 20]
  adDeltas: number[]; // e.g., [-6, -3, 0, 3, 6]
  rows: Array<{
    adDelta: number;
    adPct: number;
    cells: Array<{
      priceDelta: number;
      unitPrice: number;
      contributionMarginPct: number;
      monthlyNetProfit: number;
    }>;
  }>;
}

export function buildSensitivityMatrix(inputs: BusinessInputs): SensitivityMatrix {
  const priceDeltas = [-10, 0, 10, 20];
  const adDeltas = [-6, -3, 0, 3, 6];

  const rows = adDeltas.map((adDelta) => {
    const adPct = clamp(inputs.adSpendPct + adDelta, 0, 70);
    const cells = priceDeltas.map((priceDelta) => {
      const unitPrice = Math.max(1000, Math.round(inputs.unitPrice * (1 + priceDelta / 100)));
      const res = calculateUnitEconomics({ ...inputs, unitPrice, adSpendPct: adPct });
      return {
        priceDelta,
        unitPrice,
        contributionMarginPct: res.contributionMarginPct,
        monthlyNetProfit: res.monthlyNetProfit,
      };
    });
    return { adDelta, adPct, cells };
  });

  return { priceDeltas, adDeltas, rows };
}

export interface BepChartSeries {
  maxUnits: number;
  points: Array<{
    units: number;
    revenue: number;
    totalCost: number;
    profit: number;
  }>;
}

export function buildBepChartSeries(inputs: BusinessInputs, calc: UnitCalculation): BepChartSeries {
  const baseMax = Math.max(
    inputs.monthlyTargetUnits * 1.45,
    (calc.bepUnits ?? inputs.monthlyTargetUnits) * 1.5,
    20,
  );
  const maxUnits = Math.ceil(baseMax / 10) * 10;
  const steps = 12;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const units = Math.round((maxUnits / steps) * i);
    const revenue = units * calc.effectivePrice;
    const totalCost = inputs.monthlyFixedCost + units * calc.totalVariableDeductions;
    const profit = revenue - totalCost;
    points.push({ units, revenue, totalCost, profit });
  }
  return { maxUnits, points };
}
