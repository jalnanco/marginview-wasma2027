import React from 'react';
import {
  buildBepChartSeries,
  buildSensitivityMatrix,
  formatKRW,
  formatKRWCompact,
  formatPct,
} from '../lib/calculator';
import type { BusinessInputs, UnitCalculation } from '../lib/types';

export const WaterfallBreakdown: React.FC<{ calc: UnitCalculation }> = ({ calc }) => {
  const positiveParts = calc.breakdown.filter((b) => b.amount > 0);
  const totalPos = positiveParts.reduce((s, b) => s + b.amount, 0) || 1;

  return (
    <section className="card">
      <div className="card-title-row">
        <div>
          <h3 className="card-title">실판매가 100% 구조 분해</h3>
          <span className="card-subtitle">
            고객이 결제한 <strong className="num">{formatKRW(calc.effectivePrice)}</strong>이 어디로 나가는지 실시간 추적합니다
          </span>
        </div>
        <span
          className={`pill-tag num ${
            calc.contributionMarginPct >= 28
              ? 'pill-good'
              : calc.contributionMarginPct >= 15
                ? 'pill-warn'
                : 'pill-risk'
          }`}
        >
          공헌이익률 {formatPct(calc.contributionMarginPct)}
        </span>
      </div>

      <div className="stack-bar" role="img" aria-label="실판매가 구성 비율 막대 그래프">
        {positiveParts.map((item) => (
          <div
            key={item.key}
            className="stack-seg"
            style={{
              width: `${(item.amount / totalPos) * 100}%`,
              backgroundColor: item.color,
            }}
            title={`${item.label}: ${formatKRW(item.amount)} (${formatPct(item.pctOfEffectivePrice)})`}
          />
        ))}
      </div>

      <div className="breakdown-grid">
        {calc.breakdown.map((item) => (
          <div key={item.key} className={`breakdown-row ${item.key === 'profit' ? 'total' : ''}`}>
            <div className="breakdown-name">
              <span className="swatch" style={{ backgroundColor: item.color }} />
              <span>{item.label}</span>
            </div>
            <div className="breakdown-val">
              <span
                style={{
                  color: item.key === 'profit' ? (item.amount >= 0 ? '#0F6B5B' : '#B42318') : 'inherit',
                  fontWeight: item.key === 'profit' ? 800 : 600,
                }}
              >
                {formatKRW(item.amount)}
              </span>
              <span className="breakdown-pct">{formatPct(item.pctOfEffectivePrice)}</span>
            </div>
          </div>
        ))}
        <div className="breakdown-row">
          <div className="breakdown-name">
            <span className="swatch" style={{ backgroundColor: '#9AA3B2' }} />
            <span>월 고정비 배분 (참고 · 건당)</span>
          </div>
          <div className="breakdown-val">
            <span>{formatKRW(calc.fixedCostPerUnit)}</span>
            <span className="breakdown-pct">
              {calc.effectivePrice > 0 ? formatPct((calc.fixedCostPerUnit / calc.effectivePrice) * 100) : '—'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export const BepChart: React.FC<{ inputs: BusinessInputs; calc: UnitCalculation }> = ({
  inputs,
  calc,
}) => {
  const series = buildBepChartSeries(inputs, calc);
  const w = 520;
  const h = 250;
  const pad = { top: 22, right: 20, bottom: 38, left: 60 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const maxY = Math.max(
    ...series.points.map((p) => Math.max(p.revenue, p.totalCost)),
    inputs.monthlyFixedCost * 1.2,
    100_000,
  );

  const sx = (units: number) => pad.left + (units / series.maxUnits) * plotW;
  const sy = (val: number) => pad.top + plotH - (val / maxY) * plotH;

  const revPath = series.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.units).toFixed(1)} ${sy(p.revenue).toFixed(1)}`)
    .join(' ');
  const costPath = series.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.units).toFixed(1)} ${sy(p.totalCost).toFixed(1)}`)
    .join(' ');

  const targetX = sx(Math.min(series.maxUnits, inputs.monthlyTargetUnits));
  const bepInView = calc.bepUnits !== null && calc.bepUnits <= series.maxUnits;
  const bepX = bepInView && calc.bepUnits !== null ? sx(calc.bepUnits) : 0;
  const bepY = bepInView && calc.bepRevenue !== null ? sy(calc.bepRevenue) : 0;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const xTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <section className="card">
      <div className="card-title-row">
        <div>
          <h3 className="card-title">손익분기점 (BEP) 교차 곡선</h3>
          <span className="card-subtitle">매출선(초록)이 총비용선(주황)을 넘어서는 지점부터 흑자 전환됩니다</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="svg-chart" role="img" aria-label="손익분기점 매출 및 비용 선 그래프">
        {/* Horizontal Grid */}
        {yTicks.map((t) => {
          const y = pad.top + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={pad.left} y1={y} x2={w - pad.right} y2={y} stroke="#ECE9E2" strokeWidth="1" />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="#6C7380"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatKRWCompact(maxY * t)}
              </text>
            </g>
          );
        })}

        {/* X ticks */}
        {xTicks.map((t) => {
          const units = Math.round(series.maxUnits * t);
          const x = sx(units);
          return (
            <text
              key={t}
              x={x}
              y={h - 14}
              textAnchor="middle"
              fontSize="10.5"
              fill="#6C7380"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {units.toLocaleString('ko-KR')}건
            </text>
          );
        })}

        {/* Target Vertical Line */}
        <line
          x1={targetX}
          y1={pad.top}
          x2={targetX}
          y2={pad.top + plotH}
          stroke="#4F5D75"
          strokeDasharray="4 3"
          strokeWidth="1.2"
        />
        <text x={Math.min(w - pad.right - 2, targetX)} y={pad.top - 7} textAnchor="end" fontSize="10" fill="#4F5D75" fontWeight="700">
          목표 {inputs.monthlyTargetUnits.toLocaleString('ko-KR')}건
        </text>

        {/* Profit shading right of BEP */}
        {bepInView && calc.bepUnits !== null && (
          <polygon
            points={`${bepX},${bepY} ${sx(series.maxUnits)},${sy(series.maxUnits * calc.effectivePrice)} ${sx(series.maxUnits)},${sy(inputs.monthlyFixedCost + series.maxUnits * calc.totalVariableDeductions)}`}
            fill="rgba(15, 107, 91, 0.12)"
          />
        )}

        {/* Lines */}
        <path d={costPath} fill="none" stroke="#D4552B" strokeWidth="2.4" strokeLinecap="round" />
        <path d={revPath} fill="none" stroke="#0F6B5B" strokeWidth="2.8" strokeLinecap="round" />

        {/* BEP Dot */}
        {bepInView && calc.bepUnits !== null && (
          <g>
            <circle cx={bepX} cy={bepY} r="6" fill="#0F6B5B" stroke="#fff" strokeWidth="2" />
            <rect x={Math.min(w - pad.right - 92, Math.max(pad.left, bepX - 42))} y={Math.max(pad.top + 4, bepY - 34)} width="88" height="20" rx="5" fill="#14181F" />
            <text
              x={Math.min(w - pad.right - 48, Math.max(pad.left + 44, bepX + 2))}
              y={Math.max(pad.top + 17, bepY - 21)}
              textAnchor="middle"
              fontSize="10"
              fill="#FFFFFF"
              fontWeight="700"
            >
              BEP {calc.bepUnits.toLocaleString('ko-KR')}건
            </text>
          </g>
        )}

        {/* Legend */}
        <g transform={`translate(${pad.left + 6}, ${pad.top + 10})`}>
          <rect x="0" y="-7" width="12" height="3" rx="1.5" fill="#0F6B5B" />
          <text x="17" y="-2" fontSize="10.5" fill="#374151" fontWeight="600">월 매출</text>
          <rect x="64" y="-7" width="12" height="3" rx="1.5" fill="#D4552B" />
          <text x="81" y="-2" fontSize="10.5" fill="#374151" fontWeight="600">총비용 (고정+변동)</text>
        </g>
      </svg>
    </section>
  );
};

export const SensitivityGrid: React.FC<{ inputs: BusinessInputs }> = ({ inputs }) => {
  const matrix = buildSensitivityMatrix(inputs);

  const cellStyle = (profit: number): React.CSSProperties => {
    if (profit >= 4_000_000) return { background: '#D2EBE5', color: '#0B4A3E' };
    if (profit >= 1_500_000) return { background: '#E7F4F1', color: '#0F6B5B' };
    if (profit >= 0) return { background: '#F6F4EF', color: '#374151' };
    if (profit >= -1_500_000) return { background: '#FEF0EC', color: '#9A3412' };
    return { background: '#FDE4E1', color: '#912018' };
  };

  return (
    <section className="card">
      <div className="card-title-row">
        <div>
          <h3 className="card-title">가격 × 광고비 민감도 매트릭스</h3>
          <span className="card-subtitle">월 {inputs.monthlyTargetUnits.toLocaleString('ko-KR')}건 판매 기준 예상 월 순이익</span>
        </div>
      </div>

      <div className="matrix-wrap">
        <table className="matrix-table" aria-label="가격 및 광고비 변화에 따른 월 순이익 민감도 표">
          <thead>
            <tr>
              <th className="row-h">광고 비중</th>
              {matrix.priceDeltas.map((pd) => (
                <th key={pd}>
                  정가 {pd === 0 ? '현재' : pd > 0 ? `+${pd}%` : `${pd}%`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.rows.map((row) => (
              <tr key={row.adDelta}>
                <th className="row-h num">
                  {row.adPct.toFixed(1)}%
                  {row.adDelta === 0 ? ' (현재)' : ''}
                </th>
                {row.cells.map((cell) => {
                  const isBase = row.adDelta === 0 && cell.priceDelta === 0;
                  return (
                    <td
                      key={cell.priceDelta}
                      className={`matrix-cell ${isBase ? 'base' : ''}`}
                      style={cellStyle(cell.monthlyNetProfit)}
                      title={`정가 ${formatKRW(cell.unitPrice)} / 광고비 ${row.adPct.toFixed(1)}%`}
                    >
                      <strong>{formatKRWCompact(cell.monthlyNetProfit)}</strong>
                      <span>마진 {formatPct(cell.contributionMarginPct, 0)}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
