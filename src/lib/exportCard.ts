import { formatKRW, formatKRWCompact, formatPct } from './calculator';
import type { BusinessInputs, UnitCalculation } from './types';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function exportSummaryCardPNG(inputs: BusinessInputs, calc: UnitCalculation): void {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const font = `'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif`;

  // Warm paper background
  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(0, 0, width, height);

  // Subtle top bar accent
  ctx.fillStyle = '#0F6B5B';
  ctx.fillRect(0, 0, width, 10);

  // Main card sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E4E0D8';
  ctx.lineWidth = 2;
  roundRectPath(ctx, 48, 44, width - 96, height - 88, 22);
  ctx.fill();
  ctx.stroke();

  // Brand tag
  ctx.fillStyle = '#0F6B5B';
  roundRectPath(ctx, 92, 84, 140, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 14px ${font}`;
  ctx.fillText('MARGINVIEW REPORT', 105, 105);

  ctx.fillStyle = '#6B7280';
  ctx.font = `500 15px ${font}`;
  const today = new Date().toISOString().slice(0, 10);
  ctx.fillText(`${inputs.channelLabel} · ${today}`, 250, 106);

  // Product Title
  ctx.fillStyle = '#14181F';
  ctx.font = `800 38px ${font}`;
  const title = inputs.name.length > 26 ? `${inputs.name.slice(0, 26)}…` : inputs.name;
  ctx.fillText(title, 92, 166);

  // Health Score Pill on top right
  ctx.fillStyle = calc.healthScore >= 72 ? '#E7F3F0' : calc.healthScore >= 58 ? '#FEF3E2' : '#FEECEB';
  roundRectPath(ctx, 932, 82, 176, 86, 16);
  ctx.fill();
  ctx.fillStyle = '#4B5563';
  ctx.font = `600 14px ${font}`;
  ctx.fillText('사업성 진단 점수', 964, 112);
  ctx.fillStyle = calc.healthScore >= 72 ? '#0F6B5B' : calc.healthScore >= 58 ? '#B45309' : '#B42318';
  ctx.font = `800 34px ${font}`;
  ctx.fillText(`${calc.healthScore}점 (${calc.healthGrade})`, 956, 152);

  // KPI Grid (4 boxes)
  const kpis = [
    {
      label: '실판매가 (할인 후)',
      value: formatKRW(calc.effectivePrice),
      sub: `정가 ${formatKRW(inputs.unitPrice)} · -${inputs.discountPct}%`,
      accent: '#14181F',
    },
    {
      label: '건당 공헌이익 (세전)',
      value: formatKRW(calc.contributionBeforeTax),
      sub: `공헌이익률 ${formatPct(calc.contributionMarginPct)}`,
      accent: calc.contributionBeforeTax >= 0 ? '#0F6B5B' : '#B42318',
    },
    {
      label: '손익분기점 (BEP)',
      value: calc.bepUnits !== null ? `${calc.bepUnits.toLocaleString('ko-KR')}건` : '달성 불가',
      sub: calc.bepRevenue !== null ? `월 매출 ${formatKRWCompact(calc.bepRevenue)}` : '원가/할인 조정 필요',
      accent: '#14181F',
    },
    {
      label: `월 예상 순이익 (${inputs.monthlyTargetUnits.toLocaleString('ko-KR')}건)`,
      value: formatKRWCompact(calc.monthlyNetProfit),
      sub: `월 매출 ${formatKRWCompact(calc.monthlyRevenue)} · 고정비 차감 후`,
      accent: calc.monthlyNetProfit >= 0 ? '#0F6B5B' : '#B42318',
    },
  ];

  kpis.forEach((k, idx) => {
    const x = 92 + idx * 258;
    const y = 212;
    ctx.fillStyle = '#F8F7F4';
    ctx.strokeStyle = '#EAE6DE';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, x, y, 240, 128, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5B6270';
    ctx.font = `600 14px ${font}`;
    ctx.fillText(k.label, x + 18, y + 34);

    ctx.fillStyle = k.accent;
    ctx.font = `800 28px ${font}`;
    ctx.fillText(k.value, x + 18, y + 78);

    ctx.fillStyle = '#6B7280';
    ctx.font = `500 13px ${font}`;
    ctx.fillText(k.sub, x + 18, y + 108);
  });

  // Cost stacked bar
  ctx.fillStyle = '#14181F';
  ctx.font = `700 17px ${font}`;
  ctx.fillText('실판매가 100% 구조 분해', 92, 392);

  const barX = 92;
  const barY = 412;
  const barW = 1016;
  const barH = 44;
  ctx.fillStyle = '#ECE9E2';
  roundRectPath(ctx, barX, barY, barW, barH, 10);
  ctx.fill();

  const positiveParts = calc.breakdown.filter((b) => b.amount > 0);
  const sumPositive = positiveParts.reduce((s, b) => s + b.amount, 0) || 1;
  let cursor = barX;
  ctx.save();
  roundRectPath(ctx, barX, barY, barW, barH, 10);
  ctx.clip();
  positiveParts.forEach((b) => {
    const w = (b.amount / sumPositive) * barW;
    ctx.fillStyle = b.color;
    ctx.fillRect(cursor, barY, w + 0.5, barH);
    cursor += w;
  });
  ctx.restore();

  // Legend
  let lx = 92;
  const ly = 486;
  calc.breakdown.forEach((b, i) => {
    if (i === 4) {
      lx = 92;
    }
    const rowY = i >= 4 ? ly + 30 : ly;
    ctx.fillStyle = b.color;
    roundRectPath(ctx, lx, rowY - 12, 14, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#374151';
    ctx.font = `600 14px ${font}`;
    const txt = `${b.label} ${formatPct(b.pctOfEffectivePrice, 1)}`;
    ctx.fillText(txt, lx + 22, rowY);
    lx += 250;
  });

  // Footer
  ctx.strokeStyle = '#EAE6DE';
  ctx.beginPath();
  ctx.moveTo(92, 540);
  ctx.lineTo(1108, 540);
  ctx.stroke();

  ctx.fillStyle = '#6B7280';
  ctx.font = `500 14px ${font}`;
  ctx.fillText(
    '마진뷰 (MarginView) · 100% 브라우저 클라이언트 계산 · 외부 서버 저장 없음',
    92,
    566,
  );
  ctx.fillStyle = '#0F6B5B';
  ctx.font = `700 14px ${font}`;
  ctx.fillText('2027 AI 바이브코딩 경진대회 출품작', 886, 566);

  const link = document.createElement('a');
  const safeName = inputs.name.replace(/[^\w가-힣-]+/g, '_').slice(0, 28) || 'marginview';
  link.download = `${safeName}_손익카드.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}
