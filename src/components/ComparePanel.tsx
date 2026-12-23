import React from 'react';
import { ArrowUpRight, BookmarkPlus, Download, Trash2 } from 'lucide-react';
import { formatKRW, formatKRWCompact, formatPct } from '../lib/calculator';
import { downloadCSV } from '../lib/share';
import type { SavedScenario } from '../lib/types';

interface ComparePanelProps {
  scenarios: SavedScenario[];
  onSaveCurrent: () => void;
  onRestore: (scenario: SavedScenario) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const ComparePanel: React.FC<ComparePanelProps> = ({
  scenarios,
  onSaveCurrent,
  onRestore,
  onDelete,
  onNotify,
}) => {
  const bestProfit = scenarios.length
    ? Math.max(...scenarios.map((s) => s.summary.monthlyNetProfit))
    : 0;
  const bestScore = scenarios.length
    ? Math.max(...scenarios.map((s) => s.summary.healthScore))
    : 0;

  const handleExport = () => {
    const header = [
      '저장일시',
      '상품명',
      '채널',
      '실판매가(원)',
      '건당공헌이익(원)',
      '공헌이익률(%)',
      'BEP(건)',
      '월예상순익(원)',
      '사업성점수',
    ];
    const rows = scenarios.map((s) => [
      s.savedAt,
      s.inputs.name,
      s.inputs.channelLabel,
      Math.round(s.summary.effectivePrice),
      Math.round(s.summary.contributionBeforeTax),
      Number(s.summary.contributionMarginPct.toFixed(1)),
      s.summary.bepUnits ?? '불가',
      Math.round(s.summary.monthlyNetProfit),
      s.summary.healthScore,
    ]);
    downloadCSV('마진뷰_시나리오_비교.csv', [header, ...rows]);
    onNotify('비교 테이블을 CSV로 저장했습니다.');
  };

  return (
    <section className="card">
      <div className="card-title-row" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="card-title">저장된 시나리오 비교함 (최대 6개)</h2>
          <span className="card-subtitle">
            브라우저 로컬 저장소에만 보관되며, 가격안·채널안·할인안을 나란히 검증할 수 있습니다
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {scenarios.length > 0 && (
            <button type="button" className="btn btn-sm" onClick={handleExport}>
              <Download size={13} />
              CSV 저장
            </button>
          )}
          <button type="button" className="btn btn-sm btn-primary" onClick={onSaveCurrent}>
            <BookmarkPlus size={14} />
            현재 시나리오 저장
          </button>
        </div>
      </div>

      {scenarios.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 8px', fontWeight: 700, color: 'var(--ink)' }}>
            아직 저장된 시나리오가 없습니다
          </p>
          <p style={{ margin: '0 0 14px', fontSize: 12.5 }}>
            우측 상단 <strong>현재 시나리오 저장</strong>을 눌러 A안·B안을 저장하고 순이익과 BEP를 나란히 비교해 보세요.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={onSaveCurrent}>
            <BookmarkPlus size={14} />
            첫 시나리오 저장하기
          </button>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>시나리오 / 채널</th>
                <th className="right">실판매가</th>
                <th className="right">건당 공헌이익</th>
                <th className="right">이익률</th>
                <th className="right">BEP</th>
                <th className="right">월 예상 순익</th>
                <th className="right">건강 점수</th>
                <th className="right">작업</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{s.inputs.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      {s.inputs.channelLabel} · {s.savedAt}
                    </div>
                  </td>
                  <td className="right">{formatKRW(s.summary.effectivePrice)}</td>
                  <td
                    className="right"
                    style={{
                      fontWeight: 700,
                      color: s.summary.contributionBeforeTax >= 0 ? '#0F6B5B' : '#B42318',
                    }}
                  >
                    {formatKRW(s.summary.contributionBeforeTax)}
                  </td>
                  <td className="right">{formatPct(s.summary.contributionMarginPct)}</td>
                  <td className="right">
                    {s.summary.bepUnits !== null ? `${s.summary.bepUnits.toLocaleString('ko-KR')}건` : '불가'}
                  </td>
                  <td className="right" style={{ fontWeight: 800 }}>
                    <span
                      className={
                        s.summary.monthlyNetProfit === bestProfit && scenarios.length > 1
                          ? 'pill-tag pill-good'
                          : ''
                      }
                    >
                      {formatKRWCompact(s.summary.monthlyNetProfit)}
                    </span>
                  </td>
                  <td className="right">
                    <span
                      className={`pill-tag ${
                        s.summary.healthScore === bestScore && scenarios.length > 1
                          ? 'pill-good'
                          : s.summary.healthScore >= 65
                            ? 'pill-warn'
                            : 'pill-risk'
                      }`}
                    >
                      {s.summary.healthScore}점
                    </span>
                  </td>
                  <td className="right" style={{ whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onRestore(s)}
                      style={{ marginRight: 4 }}
                    >
                      <ArrowUpRight size={13} />
                      불러오기
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      aria-label="시나리오 삭제"
                      onClick={() => onDelete(s.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
