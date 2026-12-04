// Mejora 2 — Pay Mex Radar: Opportunity Score configurable, series diaria/semanal,
// pronóstico 7/14/30 con intervalo, anomalías, actualización bayesiana y fuentes.
import { useMemo, useState } from 'react';
import { DEMO_LABEL, type Product } from '../data/demo';
import { creatorsFor, intentFor, opportunityInputs, postsFor, radarRanking, riskNote } from '../data/radar';
import { SERIES_END } from '../data/social';
import { betaUpdate, DEFAULT_WEIGHTS, FACTOR_LABELS, holtForecast, MODEL_CATALOG, type FactorKey, type OpportunityResult, type Weights } from '../domain/opportunity';
import { classifyComment, detectAnomalies, mentionGrowth } from '../domain/social';
import { DemoBadge, Tag } from './Panel';
import { Bars, LineChart, pct } from './ui';

const PRIOR = { a: 2, b: 8 }; // prior: ~20% de intención alta, poco informativo
const INTENT_THRESHOLD = 0.15;

function weekly(series: readonly number[]): number[] {
  const out: number[] = [];
  for (let end = series.length; end > 0; end -= 7) out.unshift(series.slice(Math.max(0, end - 7), end).reduce((a, b) => a + b, 0));
  return out;
}

const bandTone = (b: OpportunityResult['band']) => (b === 'alta' ? 'ok' : b === 'media' ? 'warn' : 'err');

interface RadarViewProps {
  selectedId?: string;
  onSelect: (id: string) => void;
  onOpenSuppliers: (id: string) => void;
}

export function RadarView({ selectedId, onSelect, onOpenSuppliers }: RadarViewProps) {
  const [weights, setWeights] = useState<Weights>(DEFAULT_WEIGHTS);
  const ranking = useMemo(() => radarRanking(weights), [weights]);
  const current = ranking.find((r) => r.p.id === selectedId) ?? ranking[0];
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);

  return (
    <div className="view radar">
      <header className="view-head">
        <h2>Pay Mex Radar <DemoBadge text={DEMO_LABEL} /></h2>
        <p className="muted small">
          Opportunity Score 0–100 = factores ponderados − penalizaciones explicables. Heurístico configurable: <b>no es una probabilidad calibrada</b>. Series de menciones FICTICIAS al {SERIES_END}.
        </p>
      </header>

      <details className="card weights">
        <summary><b>Pesos del score</b> <span className="tiny muted">(suma {sum}; se normalizan a 100)</span></summary>
        <div className="weights-grid">
          {(Object.keys(weights) as FactorKey[]).map((k) => (
            <label key={k} className="field">
              <span className="tiny">{FACTOR_LABELS[k]} · <b>{weights[k]}</b></span>
              <input type="range" min={0} max={40} step={1} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })} />
            </label>
          ))}
        </div>
        <button type="button" className="btn small ghost" onClick={() => setWeights(DEFAULT_WEIGHTS)}>Restablecer pesos por defecto</button>
      </details>

      <div className="radar-layout">
        <ol className="radar-list" aria-label="Ranking de oportunidades">
          {ranking.map(({ p, o, series }, i) => {
            const g = mentionGrowth(series);
            return (
              <li key={p.id}>
                <button type="button" className={`radar-item${p.id === current.p.id ? ' on' : ''}`} onClick={() => onSelect(p.id)}>
                  <span className="rank">#{i + 1}</span>
                  <span className="emoji" aria-hidden>{p.emoji}</span>
                  <span className="grow">
                    <b>{p.name}</b>
                    <span className="tiny muted">Semana {g.weeklyChangePct === null ? 's/d' : `${g.weeklyChangePct > 0 ? '+' : ''}${g.weeklyChangePct}%`} · {p.category}</span>
                  </span>
                  <span className="score-ring sm" style={{ ['--s' as string]: o.score }}><b>{o.score}</b></span>
                  <Tag tone={bandTone(o.band)}>{o.band}</Tag>
                </button>
              </li>
            );
          })}
        </ol>
        <RadarDetail p={current.p} o={current.o} series={current.series} onOpenSuppliers={onOpenSuppliers} />
      </div>

      <section className="card">
        <h3>Catálogo honesto de modelos</h3>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Modelo</th><th>Uso</th><th>Estado</th><th>Dónde</th></tr></thead>
            <tbody>
              {MODEL_CATALOG.map((m) => (
                <tr key={m.model}><td>{m.model}</td><td className="tiny">{m.use}</td><td><Tag tone={m.status === 'implementado' ? 'ok' : 'muted'}>{m.status}</Tag></td><td className="tiny mono">{m.where}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function RadarDetail({ p, o, series, onOpenSuppliers }: { p: Product; o: OpportunityResult; series: number[]; onOpenSuppliers: (id: string) => void }) {
  const [scale, setScale] = useState<'diaria' | 'semanal'>('diaria');
  const fc = holtForecast(series);
  const anomalies = detectAnomalies(series);
  const g = mentionGrowth(series);
  const intent = intentFor(p);
  const comments = postsFor(p.id).flatMap((x) => x.comments);
  const k = comments.filter((c) => classifyComment(c).intent === 'alta').length;
  const bayes = comments.length ? betaUpdate(PRIOR.a, PRIOR.b, k, comments.length, INTENT_THRESHOLD) : null;
  const { penalties } = opportunityInputs(p);
  const creators = creatorsFor(p.id);
  const posts = postsFor(p.id);
  const wk = weekly(series);

  return (
    <section className="card radar-detail" aria-label={`Radar de ${p.name}`}>
      <header className="row gap">
        <span className="emoji big" aria-hidden>{p.emoji}</span>
        <div className="grow">
          <h3>{p.name}</h3>
          <p className="tiny muted">{p.variant} · {p.market}</p>
        </div>
        <div className="score-ring" style={{ ['--s' as string]: o.score }}><b>{o.score}</b><span>opp.</span></div>
      </header>

      <div className="row gap wrap tiny">
        <span>Día {g.dailyChangePct === null ? 's/d' : `${g.dailyChangePct}%`}</span>
        <span>Semana {g.weeklyChangePct === null ? 's/d' : `${g.weeklyChangePct}%`} ({g.last7} vs {g.prev7} menciones)</span>
        <span>Intención: {pct(intent.share)} <span className="muted">({intent.source}{intent.n ? `, n=${intent.n}` : ''})</span></span>
      </div>

      <div className="row gap">
        <h4 className="grow">Menciones ({scale})</h4>
        <div className="seg" role="group" aria-label="Escala temporal">
          {(['diaria', 'semanal'] as const).map((s) => <button type="button" key={s} className={scale === s ? 'on' : ''} aria-pressed={scale === s} onClick={() => setScale(s)}>{s}</button>)}
        </div>
      </div>
      {scale === 'diaria' ? (
        <LineChart series={series} forecast={fc} marks={anomalies.map((a) => a.index)} label={`Menciones diarias de ${p.name} con pronóstico`} />
      ) : (
        <Bars rows={wk.map((v, i) => ({ label: `S${i + 1}`, value: v }))} />
      )}
      <div className="forecast">
        {fc.map((f) => (
          <div key={f.horizon} className="fc"><span className="tiny muted">+{f.horizon} d</span><b>{f.mid}</b><span className="tiny muted">[{f.low}–{f.high}]</span></div>
        ))}
      </div>
      <p className="tiny muted">Pronóstico Holt amortiguado de menciones diarias, intervalo ~90%. {anomalies.length ? `⚠ ${anomalies.length} pico(s) atípico(s) (z robusto ${anomalies.map((a) => a.robustZ).join(', ')}): posible señal artificial o evento puntual.` : 'Sin picos atípicos detectados.'}</p>

      <div className="grid2">
        <div>
          <h4>Aportes al score</h4>
          <Bars rows={o.factors.map((f) => ({ label: `${f.label} (peso ${f.weight})`, value: f.points }))} format={(v) => `+${v}`} />
        </div>
        <div>
          <h4>Penalizaciones</h4>
          <Bars rows={o.penalties.map((x) => ({ label: `${x.label} (${pct(x.level)})`, value: x.points, tone: 'neg' as const }))} format={(v) => `${v}`} />
          <p className="tiny muted">Base {o.base} {o.penaltyTotal} = <b>{o.score}</b>. Riesgo: {riskNote(p.id)}. Saturación {pct(penalties.saturation)}.</p>
        </div>
      </div>

      <h4>Hipótesis bayesiana</h4>
      {bayes ? (
        <p className="small">
          “La tasa de intención alta supera {pct(INTENT_THRESHOLD)}”. Prior Beta({PRIOR.a},{PRIOR.b}) + {k}/{comments.length} comentarios con intención alta → media <b>{pct(bayes.mean, 1)}</b>, intervalo 90% [{pct(bayes.low, 1)}–{pct(bayes.high, 1)}], <b>P = {pct(bayes.probAbove)}</b>.
        </p>
      ) : (
        <p className="small muted">Sin comentarios analizados para este producto: la hipótesis no se actualiza (se usa la señal agregada demo).</p>
      )}

      <div className="grid2">
        <div>
          <h4>Influencers relacionados</h4>
          {creators.length ? <ul className="tiny">{creators.map((c) => <li key={c.handle}><a href={`#/influencers/${encodeURIComponent(c.handle)}`} className="mono">{c.handle}</a> · {c.platform} · intención {pct(c.intentShare)}</li>)}</ul> : <p className="tiny muted">Ninguno en la muestra demo.</p>}
        </div>
        <div>
          <h4>Publicaciones resueltas a este producto</h4>
          {posts.length ? <ul className="tiny">{posts.map((x) => <li key={x.id}><span className="mono">{x.id}</span> · {x.platform} · {x.date} · {x.comments.length} comentarios</li>)}</ul> : <p className="tiny muted">Ninguna en la muestra demo.</p>}
        </div>
      </div>

      <h4>Fuentes y tesis</h4>
      <ul className="tiny">
        {p.thesisFor.map((x) => <li key={x.text}>{x.text} · {x.date} · {x.source} <Tag tone={x.kind === 'observación' ? 'info' : 'warn'}>{x.kind}</Tag></li>)}
        {p.thesisAgainst.map((x) => <li key={x} className="err">En contra: {x}</li>)}
      </ul>
      <p className="tiny muted">{o.disclaimer}</p>
      <button type="button" className="btn small" onClick={() => onOpenSuppliers(p.id)}>Comparar proveedores por costo total →</button>
    </section>
  );
}
