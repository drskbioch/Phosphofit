import { ReactNode, useState } from "react";

const W = 720;
const LEFT = 150;
const RIGHT = 24;

export function ChartFrame({ title, caption, source, table, children }: { title: string; caption: string; source: string; table: ReactNode; children: ReactNode }) {
  const [showTable, setShowTable] = useState(false);
  return (
    <figure className="card p-4">
      <figcaption className="mb-2">
        <h3>{title}</h3>
        <p className="text-sm text-muted mt-1 leading-relaxed">{caption}</p>
      </figcaption>
      {children}
      <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-muted">Source: {source}</p>
        <button className="btn btn-ghost !min-h-8 !py-1 text-xs" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>{showTable ? "Hide table" : "Show table"}</button>
      </div>
      {showTable && <div className="mt-2 tbl-wrap">{table}</div>}
    </figure>
  );
}

export interface IntervalRow { label: string; series: number; est: number; lo: number; hi: number; note?: string }

/** dot with 95% interval per row; rows of one group (series 0, 1) sit side by side. */
export function IntervalChart({ rows, seriesNames, xLabel, fmt, zero = true, ariaLabel, domain, left = LEFT }: { rows: IntervalRow[]; seriesNames: string[]; xLabel: string; fmt: (v: number) => string; zero?: boolean; ariaLabel: string; domain?: [number, number]; left?: number }) {
  const labels = Array.from(new Set(rows.map((r) => r.label)));
  const rowH = 20 + (seriesNames.length - 1) * 16;
  const H = 40 + labels.length * (rowH + 12) + 34;
  const lo = domain ? domain[0] : Math.min(...rows.map((r) => r.lo), zero ? 0 : Infinity);
  const hi = domain ? domain[1] : Math.max(...rows.map((r) => r.hi), zero ? 0 : -Infinity);
  const pad = (hi - lo) * 0.06 || 0.05;
  const x0 = lo - pad, x1 = hi + pad;
  const sx = (v: number) => left + ((v - x0) / (x1 - x0)) * (W - left - RIGHT);
  const ticks = Array.from({ length: 6 }, (_, i) => lo + ((hi - lo) * i) / 5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={ariaLabel}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={sx(t)} x2={sx(t)} y1={24} y2={H - 30} stroke="var(--grid)" strokeWidth={1} />
          <text x={sx(t)} y={H - 14} textAnchor="middle" fontSize={11} fill="var(--axis)">{fmt(t)}</text>
        </g>
      ))}
      {zero && x0 < 0 && x1 > 0 && <line x1={sx(0)} x2={sx(0)} y1={24} y2={H - 30} stroke="var(--axis)" strokeWidth={1.5} />}
      <text x={(left + W - RIGHT) / 2} y={H - 1} textAnchor="middle" fontSize={11} fill="var(--axis)">{xLabel}</text>
      {labels.map((lab, i) => {
        const y = 34 + i * (rowH + 12);
        return (
          <g key={lab}>
            <text x={left - 10} y={y + rowH / 2 + 4} textAnchor="end" fontSize={12} fill="var(--ink)">{lab}</text>
            {rows.filter((r) => r.label === lab).map((r) => {
              const cy = y + 6 + r.series * 16;
              const color = `var(--series-${r.series + 1})`;
              return (
                <g key={r.series}>
                  <title>{`${lab}${seriesNames.length > 1 ? " (" + seriesNames[r.series] + ")" : ""}: ${fmt(r.est)} (95% interval ${fmt(r.lo)} to ${fmt(r.hi)})`}</title>
                  <line x1={sx(r.lo)} x2={sx(r.hi)} y1={cy} y2={cy} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
                  <circle cx={sx(r.est)} cy={cy} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted mb-1" aria-label="Legend">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-1.5"><span aria-hidden className="inline-block w-3 h-3 rounded-sm" style={{ background: i.color }} />{i.name}</li>
      ))}
    </ul>
  );
}

export interface StackRow { label: string; segments: { name: string; value: number; color: string }[] }

/** horizontal stacked bars; `percent` scales every bar to 100% */
export function StackedBars({ rows, percent, fmt, ariaLabel, direct }: { rows: StackRow[]; percent?: boolean; fmt: (v: number) => string; ariaLabel: string; direct?: boolean }) {
  const totals = rows.map((r) => r.segments.reduce((a, s) => a + s.value, 0));
  const max = percent ? 1 : Math.max(...totals);
  const rowH = 26;
  const H = 20 + rows.length * (rowH + 10) + 30;
  const sx = (v: number) => (v / max) * (W - LEFT - RIGHT);
  const ticks = Array.from({ length: 5 }, (_, i) => (max * i) / 4);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={ariaLabel}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={LEFT + sx(t)} x2={LEFT + sx(t)} y1={8} y2={H - 28} stroke="var(--grid)" />
          <text x={LEFT + sx(t)} y={H - 12} textAnchor="middle" fontSize={11} fill="var(--axis)">{percent ? Math.round(t * 100) + "%" : fmt(Math.round(t))}</text>
        </g>
      ))}
      {rows.map((r, i) => {
        const y = 14 + i * (rowH + 10);
        const tot = totals[i] || 1;
        let acc = 0;
        return (
          <g key={r.label}>
            <text x={LEFT - 10} y={y + rowH / 2 + 4} textAnchor="end" fontSize={12} fill="var(--ink)">{r.label}</text>
            {r.segments.map((s) => {
              const v = percent ? s.value / tot : s.value;
              const w = Math.max(sx(v) - 2, 0);
              const x = LEFT + sx(acc);
              acc += v;
              return (
                <g key={s.name}>
                  <title>{`${r.label}, ${s.name}: ${fmt(s.value)}${percent ? " (" + ((s.value / tot) * 100).toFixed(1) + "%)" : ""}`}</title>
                  <rect x={x} y={y} width={w} height={rowH} rx={3} fill={s.color} />
                  {direct && w > 54 && <text x={x + w / 2} y={y + rowH / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={s.name === "Bronze" ? "#0b1f3a" : "#ffffff"}>{s.name}</text>}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
