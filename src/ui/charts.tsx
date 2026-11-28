import { useEffect, useRef, useState, type ReactNode } from 'react';
import { addDays, diffDays, formatShort, type ISODate } from '../domain/dates';
import type { Prediction } from '../domain/cycles';
import { LH_LABELS, MUCUS_LABELS } from '../domain/labels';
import type { DayLog } from '../domain/types';

/** Width of the container, so charts are drawn at real pixel size (legible text on phones). */
function useWidth(fallback = 340) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/* ---------- Cycle ring ---------- */

export function CycleRing({ prediction, cycleDay, periodEnd, label, sub }: { prediction: Prediction; cycleDay: number; periodEnd?: ISODate; label: ReactNode; sub: ReactNode }) {
  const len = Math.max(prediction.cycleLength, cycleDay);
  const size = 240;
  const r = 98;
  const c = size / 2;
  const start = prediction.cycleStart;
  const dayOf = (d: ISODate) => diffDays(start, d) + 1;
  const pEnd = periodEnd ? dayOf(periodEnd) : prediction.periodLength;
  const fs = dayOf(prediction.fertileStart);
  const fe = dayOf(prediction.fertileEnd);
  const ov = dayOf(prediction.ovulation);
  const angle = (day: number) => ((day - 1) / len) * 2 * Math.PI - Math.PI / 2;
  const pt = (day: number, rad = r) => [c + rad * Math.cos(angle(day)), c + rad * Math.sin(angle(day))];
  const arc = (from: number, to: number) => {
    const [x1, y1] = pt(from);
    const [x2, y2] = pt(to + 1 - 0.0001);
    const large = (to + 1 - from) / len > 0.5 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
  };
  const [tx, ty] = pt(cycleDay + 0.5);
  const [ox, oy] = pt(ov + 0.5);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="chart" style={{ maxWidth: 260, margin: '0 auto' }} role="img" aria-label={`Jour ${cycleDay} du cycle`}>
      <circle cx={c} cy={c} r={r} fill="none" stroke="var(--rose-soft)" strokeWidth={16} />
      <path d={arc(1, Math.min(pEnd, len))} fill="none" stroke="var(--terra)" strokeWidth={16} strokeLinecap="round" />
      {fe >= fs && <path d={arc(Math.max(fs, 1), Math.min(fe, len))} fill="none" stroke="var(--sage)" strokeWidth={16} strokeLinecap="round" />}
      {ov <= len && <circle cx={ox} cy={oy} r={7} fill={prediction.ovulationStatus === 'estimated' ? 'var(--surface)' : 'var(--sage-deep)'} stroke="var(--sage-deep)" strokeWidth={3} />}
      <circle cx={tx} cy={ty} r={11} fill="var(--ink)" stroke="var(--surface)" strokeWidth={3} />
      <foreignObject x={40} y={62} width={160} height={120}>
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
          {label}
          {sub}
        </div>
      </foreignObject>
    </svg>
  );
}

/* ---------- Fertility chart: temperature + observation strips (shared x axis) ---------- */

export function FertilityChart({ start, length, logs, prediction, coverline, showIntercourse }: { start: ISODate; length: number; logs: DayLog[]; prediction?: Prediction; coverline?: number; showIntercourse: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const [ref, W] = useWidth();
  const padL = 40;
  const padR = 10;
  const top = 12;
  const plotH = 150;
  const strips = showIntercourse ? 3 : 2;
  const stripH = 18;
  const H = top + plotH + 22 + strips * stripH + 6;
  const byDay = new Map(logs.map((l) => [diffDays(start, l.date) + 1, l]));
  const temps = logs.filter((l) => l.bbt).map((l) => l.bbt as number);
  const lo = temps.length ? Math.floor((Math.min(...temps, coverline ?? 99) - 0.1) * 10) / 10 : 36.0;
  const hi = temps.length ? Math.ceil((Math.max(...temps, coverline ?? 0) + 0.1) * 10) / 10 : 37.2;
  const x = (day: number) => padL + ((day - 0.5) / length) * (W - padL - padR);
  const y = (t: number) => top + plotH - ((t - lo) / (hi - lo || 1)) * plotH;
  const points = [...byDay.entries()].filter(([, l]) => l.bbt).sort((a, b) => a[0] - b[0]);
  const path = points.map(([d, l], i) => `${i ? 'L' : 'M'} ${x(d)} ${y(l.bbt as number)}`).join(' ');
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += hi - lo > 1 ? 0.2 : 0.1) ticks.push(Math.round(t * 10) / 10);
  const fs = prediction ? diffDays(start, prediction.fertileStart) + 1 : undefined;
  const fe = prediction ? diffDays(start, prediction.fertileEnd) + 1 : undefined;
  const ov = prediction ? diffDays(start, prediction.ovulation) + 1 : undefined;
  const stripY = (i: number) => top + plotH + 22 + i * stripH;
  const hl = hover ? byDay.get(hover) : undefined;
  const colW = (W - padL - padR) / length;
  const mucusColor = (m?: string) => (m === 'eggwhite' ? 'var(--sage-deep)' : m === 'watery' ? 'var(--sage)' : m === 'creamy' ? 'var(--sage-soft)' : m ? 'var(--sand)' : 'none');

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart" role="img" aria-label="Courbe de température basale et observations du cycle" onMouseLeave={() => setHover(null)}>
        {fs && fe && <rect x={x(fs) - colW / 2} y={top} width={(fe - fs + 1) * colW} height={plotH} fill="var(--sage-soft)" opacity={0.6} rx={4} />}
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end">{t.toFixed(1)}</text>
          </g>
        ))}
        {coverline && <line x1={padL} x2={W - padR} y1={y(coverline)} y2={y(coverline)} stroke="var(--rose-deep)" strokeDasharray="4 4" strokeWidth={1.5} />}
        {ov && ov <= length && <line x1={x(ov)} x2={x(ov)} y1={top} y2={top + plotH} stroke="var(--sage-deep)" strokeWidth={1.5} strokeDasharray={prediction?.ovulationStatus === 'estimated' ? '3 3' : undefined} />}
        <path d={path} fill="none" stroke="var(--rose-deep)" strokeWidth={2} strokeLinejoin="round" />
        {points.map(([d, l]) => (
          <circle key={d} cx={x(d)} cy={y(l.bbt as number)} r={hover === d ? 6 : 4} fill="var(--rose-deep)" stroke="var(--surface)" strokeWidth={2} />
        ))}
        {Array.from({ length }, (_, i) => i + 1).map((d) => (
          <g key={d}>
            {(d === 1 || d % (W < 420 ? 5 : 2) === 0) && <text x={x(d)} y={top + plotH + 14} textAnchor="middle">{d}</text>}
            <rect x={x(d) - Math.min(4, colW / 2 - 1)} y={stripY(0) + 3} width={Math.min(8, colW - 2)} height={10} rx={3} fill={mucusColor(byDay.get(d)?.mucus)} />
            {byDay.get(d)?.lh && <circle cx={x(d)} cy={stripY(1) + 8} r={byDay.get(d)?.lh === 'positive' ? 5 : 3} fill={byDay.get(d)?.lh === 'positive' ? 'var(--gold)' : 'var(--sand)'} />}
            {showIntercourse && byDay.get(d)?.intercourse && <path d={`M ${x(d)} ${stripY(2) + 13} l -4 -4 a 2.5 2.5 0 0 1 4 -3 a 2.5 2.5 0 0 1 4 3 z`} fill="var(--rose)" />}
            <rect x={x(d) - colW / 2} y={0} width={colW} height={H} fill="transparent" onMouseEnter={() => setHover(d)} onClick={() => setHover(d)} />
          </g>
        ))}
        <text x={2} y={stripY(0) + 12}>Glaire</text>
        <text x={2} y={stripY(1) + 12}>LH</text>
        {showIntercourse && <text x={2} y={stripY(2) + 12}>Rapp.</text>}
        {hover && <line x1={x(hover)} x2={x(hover)} y1={top} y2={top + plotH} stroke="var(--ink-3)" strokeWidth={1} />}
      </svg>
      {hover && (
        <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%`, top: 0 }}>
          <strong>J{hover} · {formatShort(addDays(start, hover - 1))}</strong>
          {hl?.bbt && <> · {hl.bbt.toFixed(2)} °C</>}
          {hl?.mucus && <> · {MUCUS_LABELS[hl.mucus]}</>}
          {hl?.lh && <> · LH {LH_LABELS[hl.lh].toLowerCase()}</>}
          {!hl && <> · aucune donnée</>}
        </div>
      )}
    </div>
  );
}

/* ---------- Simple bar chart (single series) ---------- */

export function Bars({ data, max, unit, height = 120, color = 'var(--rose)', refLine }: { data: { label: string; value?: number; title?: string }[]; max?: number; unit?: string; height?: number; color?: string; refLine?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [ref, W] = useWidth();
  const H = height + 22;
  const m = max ?? Math.max(1, ...data.map((d) => d.value ?? 0));
  const bw = Math.min(22, (W / data.length) * 0.6);
  const x = (i: number) => (i + 0.5) * (W / data.length);
  const y = (v: number) => 6 + height - (v / m) * (height - 6);
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart" role="img" aria-label="Graphique en barres" onMouseLeave={() => setHover(null)}>
        <line className="grid" x1={0} x2={W} y1={6 + height} y2={6 + height} />
        {refLine !== undefined && <line x1={0} x2={W} y1={y(refLine)} y2={y(refLine)} stroke="var(--ink-3)" strokeDasharray="4 4" />}
        {data.map((d, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
            <rect x={x(i) - W / data.length / 2} y={0} width={W / data.length} height={H} fill="transparent" />
            {d.value !== undefined ? (
              <path d={roundedTop(x(i) - bw / 2, y(d.value), bw, 6 + height - y(d.value), 4)} fill={hover === i ? 'var(--rose-deep)' : color} />
            ) : (
              <circle cx={x(i)} cy={6 + height - 3} r={2} fill="var(--line)" />
            )}
            {(data.length <= 14 || i % Math.ceil(data.length / 10) === 0) && (
              <text x={x(i)} y={H - 4} textAnchor="middle">{d.label}</text>
            )}
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(data[hover].value ?? 0) / H) * 100}%` }}>
          {data[hover].title ?? data[hover].label} : {data[hover].value !== undefined ? `${data[hover].value}${unit ?? ''}` : 'non renseigné'}
        </div>
      )}
    </div>
  );
}

function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return '';
  const rr = Math.min(r, h, w / 2);
  return `M ${x} ${y + h} V ${y + rr} Q ${x} ${y} ${x + rr} ${y} H ${x + w - rr} Q ${x + w} ${y} ${x + w} ${y + rr} V ${y + h} Z`;
}
