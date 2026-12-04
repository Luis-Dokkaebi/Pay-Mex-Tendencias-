// Utilidades de presentación compartidas por las vistas de las 7 mejoras.
import type { ReactNode } from 'react';

export const mxn = (x: number): string => x.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
export const mxn2 = (x: number): string => x.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = (x: number, digits = 0): string => `${(x * 100).toFixed(digits)}%`;
export const nowIso = (): string => new Date().toISOString();

interface LineChartProps {
  series: readonly number[];
  forecast?: readonly { horizon: number; mid: number; low: number; high: number }[];
  marks?: readonly number[];
  height?: number;
  label: string;
}

/** Serie temporal en SVG con pronóstico (banda de intervalo) y marcas de anomalía. */
export function LineChart({ series, forecast = [], marks = [], height = 140, label }: LineChartProps) {
  const extra = forecast.length ? Math.max(...forecast.map((f) => f.horizon)) : 0;
  const n = series.length + extra;
  const all = [...series, ...forecast.map((f) => f.high)];
  const max = Math.max(...all, 1);
  const W = 600;
  const H = height;
  const x = (i: number) => (i / Math.max(n - 1, 1)) * (W - 20) + 10;
  const y = (v: number) => H - 14 - (v / max) * (H - 28);
  const path = series.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = series.length - 1;
  const fpts = [{ i: last, mid: series[last], low: series[last], high: series[last] }, ...forecast.map((f) => ({ i: last + f.horizon, ...f }))];
  const band = `${fpts.map((p) => `${x(p.i)},${y(p.high)}`).join(' ')} ${[...fpts].reverse().map((p) => `${x(p.i)},${y(p.low)}`).join(' ')}`;
  return (
    <svg className="linechart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} preserveAspectRatio="none">
      <line x1={10} x2={W - 10} y1={H - 14} y2={H - 14} className="axis" />
      {forecast.length > 0 && <polygon points={band} className="band" />}
      {forecast.length > 0 && <polyline points={fpts.map((p) => `${x(p.i)},${y(p.mid)}`).join(' ')} className="fc-line" />}
      <path d={path} className="series" />
      {marks.map((i) => <circle key={i} cx={x(i)} cy={y(series[i])} r={5} className="anomaly" />)}
      <text x={10} y={12} className="lbl">máx {Math.round(max)}</text>
      {forecast.length > 0 && <line x1={x(last)} x2={x(last)} y1={8} y2={H - 14} className="today" />}
    </svg>
  );
}

export function Bars({ rows, format = (v: number) => String(v) }: { rows: readonly { label: string; value: number; tone?: 'neg' | 'pos' }[]; format?: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1);
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div key={r.label} className="hbar">
          <span className="tiny">{r.label}</span>
          <div className="bar"><i className={r.tone ?? (r.value < 0 ? 'neg' : 'pos')} style={{ width: `${(Math.abs(r.value) / max) * 100}%` }} /></div>
          <b className="tiny num">{format(r.value)}</b>
        </div>
      ))}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span className="tiny muted">{label}</span>{children}</label>;
}

export function Notice({ text, tone = 'info', onClose }: { text: string; tone?: 'info' | 'ok' | 'err' | 'warn'; onClose?: () => void }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'err' ? 'alert' : 'status'}>
      {text}
      {onClose && <button type="button" className="linkish" onClick={onClose}>cerrar</button>}
    </div>
  );
}
