import { AGENT_BY_ID, LAYERS } from '../data/agents';
import { CREATORS, PRODUCTS } from '../data/demo';
import { rankCreators } from '../domain/influencers';
import { trendScore } from '../domain/trend';
import { collaborationMatrix, metrics, pipeline, PIPELINE_STAGES } from '../engine/selectors';
import type { RunState } from '../engine/types';
import { DemoBadge, Panel, Tag } from './Panel';

const fmtMs = (ms: number | null) => (ms === null ? '—' : `${(ms / 1000).toFixed(1)} s`);
const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);

interface SideProps {
  state: RunState;
  onSelectAgent: (id: string) => void;
  onOpen: (view: string, param?: string) => void;
}

export function LeftPanel({ state, onSelectAgent }: SideProps) {
  const m = metrics(state);
  const logs = [...state.events].reverse().slice(0, 40);
  return (
    <div className="side side-left">
      <Panel title="Estado del sistema" badge={<DemoBadge />}>
        <div className="kpis">
          <div className="kpi"><span className="kpi-v">{m.active}<small>/{m.total}</small></span><span className="kpi-l">Agentes activos</span></div>
          <div className="kpi"><span className={`kpi-v health-${m.health === 'óptima' ? 'ok' : m.health === 'degradada' ? 'warn' : 'idle'}`}>{m.health}</span><span className="kpi-l">Salud</span></div>
          <div className="kpi"><span className="kpi-v">{m.opportunities}</span><span className="kpi-l">Oportunidades detectadas</span></div>
          <div className="kpi"><span className="kpi-v">{m.solidTheses}</span><span className="kpi-l">Tesis sólidas</span></div>
        </div>
      </Panel>
      <Panel title="Flujo de tareas">
        <div className="flow-bars">
          {([
            ['En cola', m.queued, '#60a5fa'],
            ['Ejecutando', m.running, '#22d3ee'],
            ['Esperando aprobación', m.awaiting, '#ffb020'],
            ['Completadas', m.done, '#34f5a0'],
            ['Errores', m.errors, '#ff4d5e'],
          ] as const).map(([l, v, c]) => (
            <div className="flow-bar" key={l}>
              <span>{l}</span>
              <div className="bar"><i style={{ width: `${(v / m.total) * 100}%`, background: c }} /></div>
              <b>{v}</b>
            </div>
          ))}
        </div>
        <p className="tiny muted">Reintentos: {m.retries} · Tiempo medio de respuesta: {fmtMs(m.avgResponseMs)} · Mensajes: {m.messages}</p>
      </Panel>
      <Panel title="Logs" badge={<span className="tiny muted">{state.events.length} eventos</span>} className="logs-panel">
        <ol className="logs" aria-live="polite">
          {logs.length === 0 && <li className="muted">Sin actividad. Escribe un objetivo y pulsa “Ejecutar”.</li>}
          {logs.map((e) => (
            <li key={`${e.runId}-${e.seq}`} className={`log log-${e.level}`}>
              <span className="mono muted">{new Date(e.ts).toLocaleTimeString('es-MX')}</span>{' '}
              {e.agentId ? <button type="button" className="linkish mono" onClick={() => onSelectAgent(e.agentId!)}>{e.agentId}</button> : null} {e.message}
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

export function RightPanel({ state, onOpen }: SideProps) {
  const m = metrics(state);
  const stages = pipeline(state);
  const collab = collaborationMatrix(state);
  const max = Math.max(1, ...collab.cells.flat());
  const topCreators = rankCreators(CREATORS).slice(0, 4);
  const topProducts = PRODUCTS.map((p) => ({ p, s: trendScore(p.signals).score })).sort((a, b) => b.s - a.s).slice(0, 4);
  return (
    <div className="side side-right">
      <Panel title="Pipeline de orquestación">
        <ol className="pipeline">
          {PIPELINE_STAGES.map((s, i) => (
            <li key={s} className={`stage stage-${stages[i]}`}>
              <span className="stage-dot" />
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title="Mapa de colaboración" badge={<span className="tiny muted">mensajes capa→capa</span>}>
        <table className="collab">
          <thead>
            <tr><th />{collab.layers.map((l) => <th key={l} style={{ color: LAYERS[l].color }}>{l}</th>)}</tr>
          </thead>
          <tbody>
            {collab.layers.map((row, i) => (
              <tr key={row}>
                <th style={{ color: LAYERS[row].color }}>{row}</th>
                {collab.cells[i].map((v, j) => (
                  <td key={j} title={`${row} → ${collab.layers[j]}: ${v}`} style={{ background: v ? `rgba(34,211,238,${0.12 + (0.75 * v) / max})` : undefined }}>{v || ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <Panel title="Métricas" badge={<DemoBadge />}>
        <dl className="metrics">
          <dt>Tasa de validación</dt><dd>{pct(m.validationRate)}</dd>
          <dt>Proveedores encontrados / verificados</dt><dd>{m.suppliersFound} / {m.suppliersVerified}</dd>
          <dt>Cotizaciones pendientes</dt><dd>{m.quotesPending}</dd>
          <dt>Órdenes en proceso</dt><dd>{m.ordersInProcess}</dd>
          <dt>Errores / reintentos</dt><dd>{m.errors} / {m.retries}</dd>
          <dt>Integraciones</dt><dd><Tag tone="warn">0 conectadas (pendiente)</Tag></dd>
        </dl>
      </Panel>
      <Panel title="Top influencers" badge={<button type="button" className="linkish tiny" onClick={() => onOpen('influencers')}>ver todos →</button>}>
        <ol className="mini-list">
          {topCreators.map((c) => (
            <li key={c.handle}>
              <span className="mono">{c.handle}</span>
              <Tag tone="info">{c.platform}</Tag>
              <b className="score">{c.score}</b>
            </li>
          ))}
        </ol>
        <p className="tiny muted">Orden por relevancia, calidad de interacción, intención y consistencia — no por seguidores. Perfiles ficticios.</p>
      </Panel>
      <Panel title="Productos en tendencia" badge={<button type="button" className="linkish tiny" onClick={() => onOpen('tendencias')}>ver todos →</button>}>
        <ol className="mini-list">
          {topProducts.map(({ p, s }) => (
            <li key={p.id}>
              <button type="button" className="linkish" onClick={() => onOpen('tendencias', p.id)}>{p.emoji} {p.name}</button>
              <span className={p.weeklyChangePct >= 0 ? 'up' : 'down'}>{p.weeklyChangePct >= 0 ? '▲' : '▼'}{Math.abs(p.weeklyChangePct)}%</span>
              <b className="score">{s}</b>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

interface BottomProps {
  state: RunState;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onSelectAgent: (id: string) => void;
}

export function BottomStrip({ state, onApprove, onReject, onSelectAgent }: BottomProps) {
  const m = metrics(state);
  const progress = m.total ? (m.done + m.errors) / m.total : 0;
  const alerts = state.events.filter((e) => e.level === 'warn' || e.level === 'error').slice(-5).reverse();
  const evidence = [...state.evidence].reverse().slice(0, 5);
  const approvals = state.approvals.filter((a) => a.state === 'pending');
  return (
    <div className="bottom">
      <section className="b-cell">
        <h4>Orquestación <DemoBadge /></h4>
        <p className="small objective" title={state.objective}>{state.status === 'idle' ? 'Sin objetivo activo' : state.objective}</p>
        <div className="progress"><i style={{ width: `${progress * 100}%` }} /></div>
        <p className="tiny muted">Estado: <b>{state.status}</b> · {m.done}/{m.total} completados · {m.running} ejecutando · {m.awaiting} esperando</p>
      </section>
      <section className="b-cell">
        <h4>Evidencias recientes</h4>
        <ul className="tiny-list">
          {evidence.length === 0 && <li className="muted">—</li>}
          {evidence.map((e) => <li key={e.id}><button type="button" className="linkish mono" onClick={() => onSelectAgent(e.agentId)}>{e.agentId}</button> {e.text}</li>)}
        </ul>
      </section>
      <section className="b-cell">
        <h4>Alertas</h4>
        <ul className="tiny-list">
          {alerts.length === 0 && <li className="muted">Sin alertas.</li>}
          {alerts.map((e) => <li key={e.seq} className={e.level === 'error' ? 'err' : 'warn'}>{e.message}</li>)}
        </ul>
      </section>
      <section className="b-cell approvals">
        <h4>Aprobaciones humanas {approvals.length > 0 && <span className="count">{approvals.length}</span>}</h4>
        {approvals.length === 0 && <p className="tiny muted">Nada pendiente. Ninguna compra, publicación o pago ocurre sin aprobación.</p>}
        {approvals.map((a) => (
          <div key={a.id} className="approval">
            <span className="small"><b className="mono">{a.agentId}</b> {AGENT_BY_ID[a.agentId].name}</span>
            <div className="row gap">
              <button type="button" className="btn small ok" onClick={() => onApprove(a.agentId)}>Aprobar</button>
              <button type="button" className="btn small ghost" onClick={() => onReject(a.agentId)}>Rechazar</button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
