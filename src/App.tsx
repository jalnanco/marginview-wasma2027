import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookmarkPlus,
  CheckCircle2,
  GitCompareArrows,
  ImageDown,
  Layers,
  Link2,
  Printer,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { BepChart, SensitivityGrid, WaterfallBreakdown } from './components/Charts';
import { ComparePanel } from './components/ComparePanel';
import { FundingPlanner } from './components/FundingPlanner';
import { InputPanel } from './components/InputPanel';
import { PRESETS } from './data/presets';
import {
  calculateUnitEconomics,
  formatKRW,
  formatKRWCompact,
  formatPct,
} from './lib/calculator';
import { exportSummaryCardPNG } from './lib/exportCard';
import { decodeShareState, encodeShareState } from './lib/share';
import type { BusinessInputs, RewardTier, SavedScenario } from './lib/types';

type TabKey = 'simulator' | 'funding' | 'compare';

const STORAGE_KEY = 'marginview.scenarios.v1';

function loadSavedScenarios(): SavedScenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedScenario[];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function App() {
  const initial = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get('s');
    if (shared) {
      const decoded = decodeShareState(shared);
      if (decoded) {
        return {
          presetId: 'custom',
          inputs: decoded.i,
          goal: decoded.g || 30_000_000,
          tiers: Array.isArray(decoded.t) && decoded.t.length ? decoded.t : PRESETS[0].tiers,
          restored: true,
        };
      }
    }
    return {
      presetId: PRESETS[0].id,
      inputs: { ...PRESETS[0].inputs },
      goal: PRESETS[0].fundingGoal,
      tiers: PRESETS[0].tiers.map((t) => ({ ...t })),
      restored: false,
    };
  }, []);

  const [activeTab, setActiveTab] = useState<TabKey>('simulator');
  const [presetId, setPresetId] = useState<string>(initial.presetId);
  const [inputs, setInputs] = useState<BusinessInputs>(initial.inputs);
  const [fundingGoal, setFundingGoal] = useState<number>(initial.goal);
  const [tiers, setTiers] = useState<RewardTier[]>(initial.tiers);
  const [scenarios, setScenarios] = useState<SavedScenario[]>(() => loadSavedScenarios());
  const [toast, setToast] = useState<string | null>(
    initial.restored ? '공유된 시나리오를 불러왔습니다.' : null,
  );

  const calc = useMemo(() => calculateUnitEconomics(inputs), [inputs]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const notify = (msg: string) => setToast(msg);

  const handleInputChange = (patch: Partial<BusinessInputs>) => {
    setInputs((prev) => ({ ...prev, ...patch }));
  };

  const applyPreset = (id: string) => {
    const found = PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(id);
    setInputs({ ...found.inputs });
    setFundingGoal(found.fundingGoal);
    setTiers(found.tiers.map((t) => ({ ...t })));
    notify(`「${found.shortLabel}」 실사례 데이터를 적용했습니다.`);
  };

  const handleReset = () => {
    const target = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
    setInputs({ ...target.inputs });
    setFundingGoal(target.fundingGoal);
    setTiers(target.tiers.map((t) => ({ ...t })));
    notify('초기값으로 되돌렸습니다.');
  };

  const handleSaveScenario = () => {
    const now = new Date();
    const savedAt = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const entry: SavedScenario = {
      id: `sc-${Date.now()}`,
      savedAt,
      inputs: { ...inputs },
      summary: {
        effectivePrice: calc.effectivePrice,
        contributionBeforeTax: calc.contributionBeforeTax,
        contributionMarginPct: calc.contributionMarginPct,
        bepUnits: calc.bepUnits,
        monthlyNetProfit: calc.monthlyNetProfit,
        healthScore: calc.healthScore,
      },
    };
    const next = [entry, ...scenarios].slice(0, 6);
    setScenarios(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    notify('비교함에 시나리오를 저장했습니다.');
  };

  const handleRestoreScenario = (sc: SavedScenario) => {
    setInputs({ ...sc.inputs });
    setPresetId('custom');
    setActiveTab('simulator');
    notify(`「${sc.inputs.name}」 시나리오를 불러왔습니다.`);
  };

  const handleDeleteScenario = (id: string) => {
    const next = scenarios.filter((s) => s.id !== id);
    setScenarios(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleCopyShareLink = async () => {
    const encoded = encodeShareState({ i: inputs, g: fundingGoal, t: tiers });
    const url = `${window.location.origin}${window.location.pathname}?s=${encoded}`;
    window.history.replaceState(null, '', `?s=${encoded}`);
    try {
      await navigator.clipboard.writeText(url);
      notify('시나리오 공유 URL을 클립보드에 복사했습니다.');
    } catch {
      notify('주소창의 URL을 복사해 공유할 수 있습니다.');
    }
  };

  const handleExportPNG = () => {
    exportSummaryCardPNG(inputs, calc);
    notify('손익 요약 카드(PNG)를 다운로드했습니다.');
  };

  const scoreClass =
    calc.healthScore >= 72 ? 'score-good' : calc.healthScore >= 58 ? 'score-warn' : 'score-risk';

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <BarChart3 size={20} strokeWidth={2.4} />
            </div>
            <div className="brand-text">
              <div className="brand-name">
                마진뷰
                <span className="brand-badge">MarginView</span>
              </div>
              <span className="brand-sub">1인 창업 · 크라우드펀딩 · 소상공인 실시간 순수익 시뮬레이터</span>
            </div>
          </div>

          <div className="top-actions no-print">
            <button type="button" className="btn btn-sm" onClick={handleSaveScenario}>
              <BookmarkPlus size={14} />
              <span className="btn-label-hide-sm">시나리오 저장</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={handleCopyShareLink}>
              <Link2 size={14} />
              <span className="btn-label-hide-sm">공유 링크</span>
            </button>
            <button type="button" className="btn btn-sm btn-hide-mobile" onClick={() => window.print()}>
              <Printer size={14} />
              <span className="btn-label-hide-sm">인쇄</span>
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleExportPNG}>
              <ImageDown size={14} />
              <span>카드 PNG</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-wrap">
        {/* Hero Headline */}
        <div className="preset-header">
          <div className="hero-copy">
            <h1>매출이 아니라 진짜 남는 순수익을 1분 만에 검증하세요</h1>
            <p>
              수수료·광고비(ROAS)·반품 예비율·부가세를 반영한 손익분기점(BEP)과 펀딩 리워드 구성을
              로그인 없이 브라우저에서 바로 계산합니다.
            </p>
          </div>
        </div>

        {/* One-Click Presets */}
        <div className="preset-strip no-print" role="group" aria-label="실사례 프리셋">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`preset-pill ${presetId === p.id ? 'active' : ''}`}
              onClick={() => applyPreset(p.id)}
            >
              <span className="preset-badge">{p.badge}</span>
              <span className="preset-title">{p.shortLabel}</span>
              <span className="preset-desc">{p.tagline}</span>
            </button>
          ))}
        </div>

        {/* Mode Tabs */}
        <nav className="mode-tabs no-print" aria-label="기능 탭">
          <button
            type="button"
            className={`mode-tab ${activeTab === 'simulator' ? 'active' : ''}`}
            onClick={() => setActiveTab('simulator')}
          >
            <TrendingUp size={14} />
            <span>BEP 분석</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${activeTab === 'funding' ? 'active' : ''}`}
            onClick={() => setActiveTab('funding')}
          >
            <Layers size={14} />
            <span>펀딩 설계</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${activeTab === 'compare' ? 'active' : ''}`}
            onClick={() => setActiveTab('compare')}
          >
            <GitCompareArrows size={14} />
            <span>비교함</span>
            {scenarios.length > 0 && <span className="tab-count">{scenarios.length}</span>}
          </button>
        </nav>

        {/* TAB 1: UNIT ECONOMICS & BEP */}
        {activeTab === 'simulator' && (
          <div className="workbench">
            <InputPanel inputs={inputs} onChange={handleInputChange} onReset={handleReset} />

            <div className="results-stack">
              {/* Executive KPI Strip */}
              <div className="kpi-grid">
                <div className={`kpi-card ${calc.contributionBeforeTax >= 0 ? 'hero' : 'danger'}`}>
                  <span className="kpi-label">건당 공헌이익 (세전)</span>
                  <strong className={`kpi-value ${calc.contributionBeforeTax >= 0 ? 'pos' : 'neg'}`}>
                    {formatKRW(calc.contributionBeforeTax)}
                  </strong>
                  <span className="kpi-meta num">
                    공헌이익률 {formatPct(calc.contributionMarginPct)} · 실판매가 {formatKRW(calc.effectivePrice)}
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">월 예상 순이익 (고정비·세금 후)</span>
                  <strong className={`kpi-value ${calc.monthlyNetProfit >= 0 ? 'pos' : 'neg'}`}>
                    {formatKRWCompact(calc.monthlyNetProfit)}
                  </strong>
                  <span className="kpi-meta num">
                    월 매출 {formatKRWCompact(calc.monthlyRevenue)} · 건당 {formatKRW(calc.unitNetProfitAfterFixed)}
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">손익분기점 (BEP)</span>
                  <strong className="kpi-value">
                    {calc.bepUnits !== null ? `${calc.bepUnits.toLocaleString('ko-KR')}건` : '달성 불가'}
                  </strong>
                  <span className="kpi-meta num">
                    {calc.bepRevenue !== null
                      ? `월 매출 ${formatKRWCompact(calc.bepRevenue)}`
                      : '원가/할인율 조정 필요'}
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">
                    목표 순익({formatKRWCompact(inputs.monthlyTargetProfit)}) 달성
                  </span>
                  <strong className="kpi-value">
                    {calc.targetProfitUnits !== null
                      ? `${calc.targetProfitUnits.toLocaleString('ko-KR')}건`
                      : '달성 불가'}
                  </strong>
                  <span className="kpi-meta num">
                    손익분기 ROAS {calc.roasBreakEven ? `${Math.round(calc.roasBreakEven)}%` : '—'}
                  </span>
                </div>
              </div>

              {/* Health Banner */}
              <div className="health-banner">
                <div className="health-score-box">
                  <div className={`score-circle ${scoreClass}`}>{calc.healthScore}</div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14.5 }}>
                      사업성 건강도 <span className="num">{calc.healthScore}점 / 100</span> ({calc.healthGrade}등급)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      {inputs.name} · {inputs.channelLabel}
                    </div>
                  </div>
                </div>
                <div className="health-meta-stats">
                  <span>
                    안전마진율{' '}
                    <strong>{calc.marginOfSafetyPct !== null ? formatPct(calc.marginOfSafetyPct) : '—'}</strong>
                  </span>
                  <span>
                    월 예상 부가세 <strong>{formatKRWCompact(calc.monthlyNetVat)}</strong>
                  </span>
                  <span>
                    월 소득세 충당 <strong>{formatKRWCompact(calc.monthlyIncomeTax)}</strong>
                  </span>
                  <span>
                    총투입 대비 수익률{' '}
                    <strong>
                      {calc.monthlyReturnOnCostPct !== null ? formatPct(calc.monthlyReturnOnCostPct) : '—'}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Waterfall */}
              <WaterfallBreakdown calc={calc} />

              {/* BEP + Sensitivity */}
              <div className="charts-two">
                <BepChart inputs={inputs} calc={calc} />
                <SensitivityGrid inputs={inputs} />
              </div>

              {/* Actionable Diagnostics */}
              <section className="card">
                <div className="card-title-row">
                  <div>
                    <h3 className="card-title">자동 누수 진단 &amp; 원클릭 처방</h3>
                    <span className="card-subtitle">버튼을 누르면 개선 시뮬레이션 값이 즉시 반영됩니다</span>
                  </div>
                </div>
                <div className="issues-grid">
                  {calc.issues.map((issue) => (
                    <div key={issue.id} className={`issue-item ${issue.severity}`}>
                      <div>
                        <p className="issue-title">
                          {issue.severity === 'good' ? (
                            <CheckCircle2 size={15} color="#0F6B5B" />
                          ) : issue.severity === 'warn' ? (
                            <AlertTriangle size={15} color="#B45309" />
                          ) : (
                            <ShieldAlert size={15} color="#B42318" />
                          )}
                          {issue.title}
                        </p>
                        <p className="issue-desc">{issue.detail}</p>
                      </div>
                      <div className="issue-foot">
                        <span className="impact-tag">
                          {issue.monthlyImpact > 0
                            ? `월 약 +${formatKRWCompact(issue.monthlyImpact)}`
                            : '현재 구간 안정'}
                        </span>
                        {issue.patch && (
                          <button
                            type="button"
                            className="btn btn-sm no-print"
                            onClick={() => {
                              handleInputChange(issue.patch!);
                              notify(`「${issue.actionLabel}」 처방을 적용했습니다.`);
                            }}
                          >
                            {issue.actionLabel}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: FUNDING REWARD PLANNER */}
        {activeTab === 'funding' && (
          <FundingPlanner
            inputs={inputs}
            goalAmount={fundingGoal}
            tiers={tiers}
            onGoalChange={setFundingGoal}
            onTiersChange={setTiers}
            onNotify={notify}
          />
        )}

        {/* TAB 3: COMPARE VAULT */}
        {activeTab === 'compare' && (
          <ComparePanel
            scenarios={scenarios}
            onSaveCurrent={handleSaveScenario}
            onRestore={handleRestoreScenario}
            onDelete={handleDeleteScenario}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Sticky KPI Bar */}
      <div className="mobile-sticky-bar no-print" aria-live="polite">
        <div className="m-kpi">
          <span>건당 이익</span>
          <strong className={calc.contributionBeforeTax >= 0 ? 'pos' : 'neg'}>
            {formatKRW(calc.contributionBeforeTax)}
          </strong>
        </div>
        <div className="m-kpi">
          <span>마진율</span>
          <strong>{formatPct(calc.contributionMarginPct)}</strong>
        </div>
        <div className="m-kpi">
          <span>BEP</span>
          <strong>{calc.bepUnits !== null ? `${calc.bepUnits.toLocaleString('ko-KR')}건` : '불가'}</strong>
        </div>
        <button type="button" className="btn btn-sm btn-primary" onClick={handleExportPNG}>
          <ImageDown size={13} />
          카드
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      <footer className="footer">
        <div className="footer-inner">
          <span>
            마진뷰 (MarginView) — 100% 브라우저 클라이언트 계산 · 외부 API·로그인·서버 저장 없음
          </span>
          <span>참고용 간편 추정치이며 실제 세무 신고·수수료 정산은 세무사 및 플랫폼 계약서를 확인하세요.</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
