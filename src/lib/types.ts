export type TaxMode = 'general' | 'simplified' | 'exempt';

export type PresetCategory = 'funding' | 'commerce' | 'cafe' | 'saas';

export interface BusinessInputs {
  name: string;
  category: PresetCategory;
  channelLabel: string;
  unitPrice: number; // 정가 (VAT 포함, KRW)
  discountPct: number; // 평균 할인율 (%)
  cogs: number; // 단위 원가 / 매입가 (KRW)
  cogsVatable: boolean; // 원가 세금계산서/매입세액 공제 여부
  packaging: number; // 포장·부자재비 (KRW)
  shippingPerUnit: number; // 건당 판매자 부담 배송·물류비 (KRW)
  platformFeePct: number; // 플랫폼·마켓·펀딩 수수료 (%)
  pgFeePct: number; // PG·결제 수수료 (%)
  adSpendPct: number; // 매출 대비 광고·마케팅비 비중 (%)
  returnRatePct: number; // 반품·폐기·예비비 충당률 (%)
  taxMode: TaxMode; // 부가세 과세 유형
  incomeTaxReservePct: number; // 종합소득세/법인세 충당률 (%)
  monthlyFixedCost: number; // 월 고정비 (KRW)
  monthlyTargetUnits: number; // 월 예상/목표 판매량 (건)
  monthlyTargetProfit: number; // 목표 월 순이익 (KRW)
}

export interface BreakdownItem {
  key: string;
  label: string;
  amount: number;
  pctOfEffectivePrice: number;
  color: string;
}

export interface HealthIssue {
  id: string;
  severity: 'good' | 'warn' | 'risk';
  title: string;
  detail: string;
  actionLabel: string;
  monthlyImpact: number; // 예상 월 개선액 (KRW)
  patch?: Partial<BusinessInputs>;
}

export interface UnitCalculation {
  effectivePrice: number;
  discountAmount: number;
  platformFee: number;
  pgFee: number;
  adSpend: number;
  returnReserve: number;
  outputVat: number;
  inputVat: number;
  netVat: number;
  variableCostExTax: number;
  totalVariableDeductions: number;
  contributionBeforeTax: number; // 건당 공헌이익 (세전 영업이익 기여분)
  contributionMarginPct: number;
  fixedCostPerUnit: number;
  operatingProfitPerUnit: number; // 월 목표 수량 기준 고정비 반영 세전 건당 이익
  incomeTaxReservePerUnit: number;
  unitNetProfitAfterFixed: number; // 월 목표 수량 기준 고정비·소득세 반영 건당 순익
  unitNetMarginPct: number;
  roasBreakEven: number | null; // 손익분기 ROAS (%)
  currentRoas: number | null;
  bepUnits: number | null;
  bepRevenue: number | null;
  marginOfSafetyPct: number | null;
  targetProfitUnits: number | null;
  monthlyRevenue: number;
  monthlyVariableTotal: number;
  monthlyContributionTotal: number;
  monthlyOperatingProfit: number;
  monthlyIncomeTax: number;
  monthlyNetProfit: number;
  monthlyNetVat: number;
  monthlyReturnOnCostPct: number | null;
  healthScore: number;
  healthGrade: 'S' | 'A' | 'B' | 'C' | 'D';
  breakdown: BreakdownItem[];
  issues: HealthIssue[];
}

export interface RewardTier {
  id: string;
  label: string;
  packUnits: number; // 리워드 1건당 포함 수량
  discountPct: number; // 정가 합계 대비 할인율 (%)
  extraGiftCost: number; // 추가 사은품·전용 패키지 비용 (KRW)
  mixPct: number; // 전체 주문 비중 (%)
  shippingOverride?: number; // 묶음배송 시 건당 배송비
}

export interface TierResult extends RewardTier {
  bundleListPrice: number;
  tierPrice: number;
  unitNetVat: number;
  platformAndPgFee: number;
  adSpend: number;
  returnReserve: number;
  productionAndPackCost: number;
  shippingCost: number;
  contributionBeforeTax: number;
  contributionMarginPct: number;
  estimatedOrders: number;
  estimatedRevenue: number;
  estimatedProfitBeforeFixed: number;
}

export interface FundingPlanResult {
  goalAmount: number;
  tiers: TierResult[];
  weightedOrderPrice: number;
  weightedContributionPerOrder: number;
  totalEstimatedOrders: number;
  totalEstimatedRevenue: number;
  totalContributionBeforeFixed: number;
  estimatedNetProfit: number;
  totalMixPct: number;
  bepGoalOrders: number | null;
  targetAchievementPct: number;
}

export interface SavedScenario {
  id: string;
  savedAt: string;
  inputs: BusinessInputs;
  summary: {
    effectivePrice: number;
    contributionBeforeTax: number;
    contributionMarginPct: number;
    bepUnits: number | null;
    monthlyNetProfit: number;
    healthScore: number;
  };
}

export interface PresetDefinition {
  id: string;
  badge: string;
  shortLabel: string;
  tagline: string;
  inputs: BusinessInputs;
  fundingGoal: number;
  tiers: RewardTier[];
}
