import React, { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { BusinessInputs, TaxMode } from '../lib/types';

interface InputPanelProps {
  inputs: BusinessInputs;
  onChange: (patch: Partial<BusinessInputs>) => void;
  onReset: () => void;
}

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  short?: boolean;
  hintLeft?: string;
  hintRight?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  short,
  hintLeft,
  hintRight,
  onChange,
}) => (
  <div className="slider-field">
    <div className="slider-head">
      <label htmlFor={id}>{label}</label>
      <div className="slider-val-wrap">
        <input
          id={id}
          type="number"
          className={`slider-num ${short ? 'short' : ''}`}
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max * 5}
          step={step}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            onChange(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
          }}
        />
        <span className="slider-unit">{unit}</span>
      </div>
    </div>
    <input
      type="range"
      aria-label={`${label} 슬라이더`}
      min={min}
      max={max}
      step={step}
      value={Math.min(max, Math.max(min, value))}
      onChange={(e) => onChange(Number(e.target.value))}
    />
    {(hintLeft || hintRight) && (
      <div className="hint-line">
        <span>{hintLeft ?? ''}</span>
        <span className="num">{hintRight ?? ''}</span>
      </div>
    )}
  </div>
);

export const InputPanel: React.FC<InputPanelProps> = ({ inputs, onChange, onReset }) => {
  const [showAdvanced, setShowAdvanced] = useState(true);
  const roasText = inputs.adSpendPct > 0 ? `ROAS ${Math.round(10000 / inputs.adSpendPct)}%` : '무광고(오가닉)';

  return (
    <aside className="card input-stack" aria-label="수익 구조 입력 패널">
      <div className="card-title-row" style={{ marginBottom: 4 }}>
        <h2 className="card-title">
          <SlidersHorizontal size={16} color="#0F6B5B" />
          단위 원가·수수료 설정
        </h2>
        <button type="button" className="btn btn-sm btn-ghost no-print" onClick={onReset} title="현재 프리셋 초기화">
          <RotateCcw size={13} />
          초기화
        </button>
      </div>

      {/* Product Identity */}
      <div className="field-group">
        <div className="group-label">상품 · 채널</div>
        <div>
          <input
            type="text"
            className="text-input"
            aria-label="상품 또는 프로젝트 이름"
            value={inputs.name}
            maxLength={50}
            placeholder="예: 모듈형 데스크 라이트 1차 펀딩"
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </div>
        <div>
          <input
            type="text"
            className="text-input"
            aria-label="판매 채널"
            value={inputs.channelLabel}
            maxLength={40}
            placeholder="예: 와디즈 펀딩 / 스마트스토어"
            onChange={(e) => onChange({ channelLabel: e.target.value })}
            style={{ height: 32, fontSize: 12.5, color: 'var(--ink-secondary)' }}
          />
        </div>
      </div>

      {/* Pricing */}
      <div className="field-group">
        <div className="group-label">판매가 · 할인</div>
        <SliderRow
          id="in-price"
          label="정가 (VAT 포함)"
          value={inputs.unitPrice}
          min={3000}
          max={250000}
          step={500}
          unit="원"
          onChange={(v) => onChange({ unitPrice: v })}
        />
        <SliderRow
          id="in-discount"
          label="평균 할인율"
          value={inputs.discountPct}
          min={0}
          max={60}
          step={1}
          unit="%"
          short
          hintLeft="할인 후 실판매가"
          hintRight={`${Math.round(inputs.unitPrice * (1 - inputs.discountPct / 100)).toLocaleString('ko-KR')}원`}
          onChange={(v) => onChange({ discountPct: v })}
        />
      </div>

      {/* Variable Costs */}
      <div className="field-group">
        <div className="group-label">원가 · 물류 · 수수료</div>
        <SliderRow
          id="in-cogs"
          label="제품·서비스 원가"
          value={inputs.cogs}
          min={0}
          max={120000}
          step={100}
          unit="원"
          onChange={(v) => onChange({ cogs: v })}
        />
        <label className="check-row">
          <input
            type="checkbox"
            checked={inputs.cogsVatable}
            onChange={(e) => onChange({ cogsVatable: e.target.checked })}
          />
          원가 세금계산서 수취 (매입세액 공제 적용)
        </label>

        <div className="two-col">
          <div>
            <label htmlFor="in-pack" className="group-label" style={{ display: 'block', marginBottom: 4 }}>
              포장·부자재 (원)
            </label>
            <input
              id="in-pack"
              type="number"
              className="num-input num"
              min={0}
              step={100}
              value={inputs.packaging}
              onChange={(e) => onChange({ packaging: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
          <div>
            <label htmlFor="in-ship" className="group-label" style={{ display: 'block', marginBottom: 4 }}>
              배송·물류비 (원)
            </label>
            <input
              id="in-ship"
              type="number"
              className="num-input num"
              min={0}
              step={100}
              value={inputs.shippingPerUnit}
              onChange={(e) => onChange({ shippingPerUnit: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
        </div>

        <SliderRow
          id="in-platform-fee"
          label="플랫폼·마켓·펀딩 수수료"
          value={inputs.platformFeePct}
          min={0}
          max={30}
          step={0.1}
          unit="%"
          short
          onChange={(v) => onChange({ platformFeePct: v })}
        />
        <SliderRow
          id="in-pg-fee"
          label="PG·결제 수수료"
          value={inputs.pgFeePct}
          min={0}
          max={8}
          step={0.1}
          unit="%"
          short
          onChange={(v) => onChange({ pgFeePct: v })}
        />
        <SliderRow
          id="in-ad"
          label="광고·마케팅비 비중"
          value={inputs.adSpendPct}
          min={0}
          max={45}
          step={0.5}
          unit="%"
          short
          hintLeft="매출 대비 광고 효율 환산"
          hintRight={roasText}
          onChange={(v) => onChange({ adSpendPct: v })}
        />
        <SliderRow
          id="in-return"
          label="반품·파손·폐기 예비율"
          value={inputs.returnRatePct}
          min={0}
          max={15}
          step={0.5}
          unit="%"
          short
          onChange={(v) => onChange({ returnRatePct: v })}
        />
      </div>

      {/* Advanced: Fixed Costs & Taxes */}
      <div className="field-group">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setShowAdvanced((s) => !s)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
          }}
        >
          <span className="group-label">고정비 · 목표 수량 · 세금</span>
          {showAdvanced ? <ChevronUp size={15} color="#6c7380" /> : <ChevronDown size={15} color="#6c7380" />}
        </button>

        {showAdvanced && (
          <>
            <SliderRow
              id="in-fixed"
              label="월 고정비 (임대·인건비·SaaS)"
              value={inputs.monthlyFixedCost}
              min={0}
              max={15000000}
              step={100000}
              unit="원"
              onChange={(v) => onChange({ monthlyFixedCost: v })}
            />
            <SliderRow
              id="in-target-units"
              label="예상 월 판매 수량"
              value={inputs.monthlyTargetUnits}
              min={10}
              max={3000}
              step={10}
              unit="건"
              short
              onChange={(v) => onChange({ monthlyTargetUnits: Math.max(1, v) })}
            />
            <div>
              <span className="group-label" style={{ display: 'block', marginBottom: 6 }}>
                부가가치세 과세 유형
              </span>
              <div className="seg-toggle" role="group" aria-label="과세 유형 선택">
                {([
                  ['general', '일반 10%'],
                  ['simplified', '간이 ~1.5%'],
                  ['exempt', '면세 0%'],
                ] as Array<[TaxMode, string]>).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`seg-btn ${inputs.taxMode === mode ? 'active' : ''}`}
                    onClick={() => onChange({ taxMode: mode })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="two-col">
              <div>
                <label htmlFor="in-itax" className="group-label" style={{ display: 'block', marginBottom: 4 }}>
                  소득세 충당률 (%)
                </label>
                <input
                  id="in-itax"
                  type="number"
                  className="num-input num"
                  min={0}
                  max={45}
                  step={1}
                  value={inputs.incomeTaxReservePct}
                  onChange={(e) =>
                    onChange({ incomeTaxReservePct: Math.min(45, Math.max(0, Number(e.target.value) || 0)) })
                  }
                />
              </div>
              <div>
                <label htmlFor="in-goal-profit" className="group-label" style={{ display: 'block', marginBottom: 4 }}>
                  목표 월 순익 (원)
                </label>
                <input
                  id="in-goal-profit"
                  type="number"
                  className="num-input num"
                  min={0}
                  step={100000}
                  value={inputs.monthlyTargetProfit}
                  onChange={(e) =>
                    onChange({ monthlyTargetProfit: Math.max(0, Number(e.target.value) || 0) })
                  }
                />
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
