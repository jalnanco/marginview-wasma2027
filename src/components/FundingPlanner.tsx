import React from 'react';
import { Download, Plus, Trash2, Sparkles } from 'lucide-react';
import {
  calculateFundingPlan,
  formatKRW,
  formatKRWCompact,
  formatPct,
} from '../lib/calculator';
import { downloadCSV } from '../lib/share';
import type { BusinessInputs, RewardTier } from '../lib/types';

interface FundingPlannerProps {
  inputs: BusinessInputs;
  goalAmount: number;
  tiers: RewardTier[];
  onGoalChange: (goal: number) => void;
  onTiersChange: (tiers: RewardTier[]) => void;
  onNotify: (msg: string) => void;
}

export const FundingPlanner: React.FC<FundingPlannerProps> = ({
  inputs,
  goalAmount,
  tiers,
  onGoalChange,
  onTiersChange,
  onNotify,
}) => {
  const plan = calculateFundingPlan(inputs, tiers, goalAmount);

  const updateTier = (id: string, patch: Partial<RewardTier>) => {
    onTiersChange(tiers.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const addTier = () => {
    const nextIdx = tiers.length + 1;
    onTiersChange([
      ...tiers,
      {
        id: `tier-${Date.now()}`,
        label: `스페셜 리워드 ${nextIdx}`,
        packUnits: 2,
        discountPct: 25,
        extraGiftCost: 0,
        mixPct: 10,
      },
    ]);
  };

  const removeTier = (id: string) => {
    if (tiers.length <= 1) return;
    onTiersChange(tiers.filter((t) => t.id !== id));
  };

  const handleExportCSV = () => {
    const header = [
      '리워드명',
      '구성수량',
      '할인율(%)',
      '리워드가격(원)',
      '비중(%)',
      '예상주문(건)',
      '예상매출(원)',
      '건당공헌이익(원)',
      '공헌이익률(%)',
    ];
    const rows = plan.tiers.map((t) => [
      t.label,
      t.packUnits,
      t.discountPct,
      Math.round(t.tierPrice),
      t.mixPct,
      t.estimatedOrders,
      Math.round(t.estimatedRevenue),
      Math.round(t.contributionBeforeTax),
      Number(t.contributionMarginPct.toFixed(1)),
    ]);
    downloadCSV(`마진뷰_펀딩리워드_${inputs.name.slice(0, 16)}.csv`, [header, ...rows]);
    onNotify('펀딩 리워드 설계표를 CSV로 저장했습니다.');
  };

  return (
    <div className="results-stack">
      {/* Top Goal Bar */}
      <section className="card">
        <div className="card-title-row" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="card-title">
              <Sparkles size={16} color="#0F6B5B" />
              크라우드펀딩 리워드 티어 설계기
            </h2>
            <span className="card-subtitle">
              정가 <strong className="num">{formatKRW(inputs.unitPrice)}</strong> · 수수료{' '}
              <strong className="num">{(inputs.platformFeePct + inputs.pgFeePct).toFixed(1)}%</strong> · 광고비{' '}
              <strong className="num">{inputs.adSpendPct.toFixed(1)}%</strong> 기준 실시간 연동
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label htmlFor="funding-goal" className="group-label" style={{ whiteSpace: 'nowrap' }}>
              목표 펀딩액
            </label>
            <input
              id="funding-goal"
              type="number"
              className="num-input num"
              style={{ width: 150 }}
              step={1000000}
              min={500000}
              value={goalAmount}
              onChange={(e) => onGoalChange(Math.max(500000, Number(e.target.value) || 0))}
            />
            <button type="button" className="btn btn-sm" onClick={handleExportCSV}>
              <Download size={13} />
              CSV 저장
            </button>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card hero">
            <span className="kpi-label">예상 최종 순이익 (고정비·소득세 차감)</span>
            <strong className={`kpi-value ${plan.estimatedNetProfit >= 0 ? 'pos' : 'neg'}`}>
              {formatKRWCompact(plan.estimatedNetProfit)}
            </strong>
            <span className="kpi-meta num">총 매출 {formatKRWCompact(plan.totalEstimatedRevenue)}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">필요 총 서포터 (주문 건수)</span>
            <strong className="kpi-value">{plan.totalEstimatedOrders.toLocaleString('ko-KR')}명</strong>
            <span className="kpi-meta num">
              펀딩 BEP {plan.bepGoalOrders !== null ? `${plan.bepGoalOrders.toLocaleString('ko-KR')}명` : '달성 불가'}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">평균 객단가 (가중 평균)</span>
            <strong className="kpi-value">{formatKRW(plan.weightedOrderPrice)}</strong>
            <span className="kpi-meta num">건당 평균 공헌이익 {formatKRW(plan.weightedContributionPerOrder)}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">리워드 비중 합계</span>
            <strong className={`kpi-value ${Math.abs(plan.totalMixPct - 100) < 0.1 ? 'pos' : ''}`}>
              {plan.totalMixPct.toFixed(0)}%
            </strong>
            <span className="kpi-meta">
              {Math.abs(plan.totalMixPct - 100) < 0.1 ? '정확히 100% 배분됨' : '자동 정규화 계산 중'}
            </span>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <div className="hint-line">
            <span>목표 달성 시뮬레이션</span>
            <span className="num">
              {formatKRWCompact(plan.totalEstimatedRevenue)} / {formatKRWCompact(plan.goalAmount)} (
              {formatPct(plan.targetAchievementPct, 0)})
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${Math.min(100, Math.max(0, plan.targetAchievementPct))}%` }}
            />
          </div>
        </div>
      </section>

      {/* Editable Tier Table */}
      <section className="card">
        <div className="card-title-row">
          <div>
            <h3 className="card-title">리워드 구성표 (직접 편집)</h3>
            <span className="card-subtitle">묶음 수량·할인율·사은품 비용·비중을 바꾸면 모든 수치가 즉시 재계산됩니다</span>
          </div>
          <button type="button" className="btn btn-sm btn-primary" onClick={addTier}>
            <Plus size={14} />
            리워드 추가
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>리워드 이름</th>
                <th className="right" style={{ width: 82 }}>수량</th>
                <th className="right" style={{ width: 86 }}>할인(%)</th>
                <th className="right" style={{ width: 96 }}>사은품(원)</th>
                <th className="right" style={{ width: 86 }}>비중(%)</th>
                <th className="right">혜택가</th>
                <th className="right">예상 주문</th>
                <th className="right">건당 이익</th>
                <th className="right">이익률</th>
                <th style={{ width: 42 }} />
              </tr>
            </thead>
            <tbody>
              {plan.tiers.map((tier) => (
                <tr key={tier.id}>
                  <td>
                    <input
                      type="text"
                      className="table-input name"
                      value={tier.label}
                      aria-label="리워드 이름"
                      onChange={(e) => updateTier(tier.id, { label: e.target.value })}
                    />
                  </td>
                  <td className="right">
                    <input
                      type="number"
                      className="table-input num-sm"
                      min={1}
                      max={50}
                      value={tier.packUnits}
                      aria-label="포함 수량"
                      onChange={(e) =>
                        updateTier(tier.id, { packUnits: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </td>
                  <td className="right">
                    <input
                      type="number"
                      className="table-input num-sm"
                      min={0}
                      max={70}
                      value={tier.discountPct}
                      aria-label="할인율"
                      onChange={(e) =>
                        updateTier(tier.id, { discountPct: Math.min(70, Math.max(0, Number(e.target.value) || 0)) })
                      }
                    />
                  </td>
                  <td className="right">
                    <input
                      type="number"
                      className="table-input num-sm"
                      min={0}
                      step={100}
                      value={tier.extraGiftCost}
                      aria-label="추가 사은품 비용"
                      onChange={(e) =>
                        updateTier(tier.id, { extraGiftCost: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </td>
                  <td className="right">
                    <input
                      type="number"
                      className="table-input num-sm"
                      min={0}
                      max={100}
                      value={tier.mixPct}
                      aria-label="예상 비중"
                      onChange={(e) =>
                        updateTier(tier.id, { mixPct: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </td>
                  <td className="right" style={{ fontWeight: 700 }}>
                    {formatKRW(tier.tierPrice)}
                  </td>
                  <td className="right">{tier.estimatedOrders.toLocaleString('ko-KR')}건</td>
                  <td
                    className="right"
                    style={{
                      fontWeight: 700,
                      color: tier.contributionBeforeTax >= 0 ? '#0F6B5B' : '#B42318',
                    }}
                  >
                    {formatKRW(tier.contributionBeforeTax)}
                  </td>
                  <td className="right">
                    <span
                      className={`pill-tag ${
                        tier.contributionMarginPct >= 25
                          ? 'pill-good'
                          : tier.contributionMarginPct >= 12
                            ? 'pill-warn'
                            : 'pill-risk'
                      }`}
                    >
                      {formatPct(tier.contributionMarginPct)}
                    </span>
                  </td>
                  <td className="right">
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      disabled={tiers.length <= 1}
                      onClick={() => removeTier(tier.id)}
                      aria-label="리워드 삭제"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
