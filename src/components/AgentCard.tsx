import { AGENT_BY_ID, EDGE_TYPE_META, LAYERS, incoming, outgoing, type Edge } from '../data/agents';
import { STATUS_COLOR, STATUS_LABEL, type RunState } from '../engine/types';
import { DemoBadge, Tag } from './Panel';

interface AgentCardProps {
  agentId: string;
  state: RunState;
  canBack: boolean;
  canForward: boolean;
  onNavigate: (id: string) => void;
  onBack: () => void;
  onForward: () => void;
  onClose: () => void;
  onFocus: (id: string) => void;
}

function EdgeLink({ edge, dir, state, onNavigate }: { edge: Edge; dir: 'in' | 'out'; state: RunState; onNavigate: (id: string) => void }) {
  const other = dir === 'in' ? edge.from : edge.to;
  const meta = EDGE_TYPE_META[edge.type];
  const n = state.messageCounts[edge.id] ?? 0;
  const st = state.agents[other]?.status ?? 'idle';
  return (
    <li>
      <button type="button" className="edge-link" onClick={() => onNavigate(other)} title={`Abrir ${other}`}>
        <span className="edge-dir" style={{ color: meta.color }}>{dir === 'in' ? '⟵' : '⟶'}</span>
        <span className="mono">{other}</span>
        <span className="edge-name">{AGENT_BY_ID[other].name}</span>
        <span className="edge-type" style={{ borderColor: meta.color, color: meta.color }}>{meta.label}</span>
        <span className="dot" style={{ background: STATUS_COLOR[st] }} title={STATUS_LABEL[st]} />
      </button>
      <div className="edge-meta">
        {edge.label} · mensajes: {n} · dato transmitido: <em>no registrado por backend (demo)</em>
      </div>
    </li>
  );
}

export function AgentCard({ agentId, state, canBack, canForward, onNavigate, onBack, onForward, onClose, onFocus }: AgentCardProps) {
  const a = AGENT_BY_ID[agentId];
  const rt = state.agents[agentId];
  const ins = incoming(agentId);
  const outs = outgoing(agentId);
  const evidence = state.evidence.filter((e) => e.agentId === agentId);
  const layer = LAYERS[a.layer];
  const current = rt.status === 'running' ? `${a.processes[0]}…` : rt.lastResult ?? '—';

  return (
    <aside className="agent-card" aria-label={`Ficha de ${a.id}`} style={{ ['--c' as string]: layer.color }}>
      <header className="agent-card-head">
        <div className="nav-btns">
          <button type="button" onClick={onBack} disabled={!canBack} aria-label="Agente anterior">‹</button>
          <button type="button" onClick={onForward} disabled={!canForward} aria-label="Agente siguiente">›</button>
        </div>
        <div className="agent-id mono">{a.id}</div>
        <button type="button" className="close" onClick={onClose} aria-label="Cerrar ficha">✕</button>
      </header>
      <h2>{a.name}</h2>
      <div className="row wrap gap">
        <Tag tone="violet">{layer.name}</Tag>
        <span className="status-pill" style={{ color: STATUS_COLOR[rt.status], borderColor: STATUS_COLOR[rt.status] }}>● {STATUS_LABEL[rt.status]}</span>
        <DemoBadge />
      </div>
      <p className="purpose">{a.purpose}</p>
      <div className="row gap">
        <button type="button" className="btn small" onClick={() => onFocus(a.id)}>◎ Orientar cerebro aquí</button>
        {a.id !== 'AG-00' && <button type="button" className="btn small ghost" onClick={() => onNavigate('AG-00')}>⌂ Volver al orquestador</button>}
      </div>

      <section>
        <h3>Tarea actual / último resultado</h3>
        <p className="mono small">{current}</p>
        {rt.durationMs !== undefined && <p className="small muted">Tiempo de ejecución: {(rt.durationMs / 1000).toFixed(1)} s (simulado) · intentos: {rt.attempts}</p>}
      </section>

      <section className="grid3">
        <div><h3>Entradas</h3><ul>{a.inputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div><h3>Procesos</h3><ul>{a.processes.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div><h3>Salidas</h3><ul>{a.outputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </section>

      <section>
        <h3>Agentes anteriores ({ins.length})</h3>
        {ins.length ? <ul className="edges">{ins.map((e) => <EdgeLink key={e.id} edge={e} dir="in" state={state} onNavigate={onNavigate} />)}</ul> : <p className="muted small">Ninguno (agente raíz)</p>}
        <h3>Agentes siguientes ({outs.length})</h3>
        {outs.length ? <ul className="edges">{outs.map((e) => <EdgeLink key={e.id} edge={e} dir="out" state={state} onNavigate={onNavigate} />)}</ul> : <p className="muted small">Ninguno (agente terminal)</p>}
      </section>

      <section>
        <h3>Subagentes desplegados</h3>
        {a.subagents.length ? <div className="row wrap gap">{a.subagents.map((s) => <Tag key={s} tone="info">{a.id}.{s}</Tag>)}</div> : <p className="muted small">No despliega subagentes en este plan.</p>}
      </section>

      <section className="grid2">
        <div>
          <h3>Autonomía y permisos</h3>
          <p className="small"><b>{a.autonomy}</b>{a.requiresApproval && ' · requiere aprobación humana para acciones sensibles'}</p>
          <ul>{a.permissions.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
        <div>
          <h3>Fuentes utilizadas</h3>
          <ul>{a.sources.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </section>

      <section>
        <h3>Evidencias ({evidence.length})</h3>
        {evidence.length ? <ul>{evidence.map((e) => <li key={e.id} className="small">{e.text} <Tag tone={e.quality === 'alta' ? 'ok' : e.quality === 'media' ? 'warn' : 'muted'}>calidad {e.quality}</Tag></li>)}</ul> : <p className="muted small">Sin evidencias registradas en esta ejecución.</p>}
      </section>

      <section>
        <h3>Errores y advertencias</h3>
        {rt.errors.length + rt.warnings.length ? (
          <ul>
            {rt.errors.map((x, i) => <li key={`e${i}`} className="err small">{x}</li>)}
            {rt.warnings.map((x, i) => <li key={`w${i}`} className="warn small">{x}</li>)}
          </ul>
        ) : <p className="muted small">Sin errores ni advertencias.</p>}
      </section>

      <section>
        <h3>Historial</h3>
        {rt.history.length ? (
          <ol className="history">{[...rt.history].reverse().slice(0, 12).map((h, i) => <li key={i} className="small"><span className="mono muted">{new Date(h.at).toLocaleTimeString('es-MX')}</span> <span style={{ color: STATUS_COLOR[h.status] }}>{STATUS_LABEL[h.status]}</span> — {h.note}</li>)}</ol>
        ) : <p className="muted small">Sin historial todavía. Ejecuta un objetivo.</p>}
      </section>
      <p className="tiny muted">Consumo (tokens/costo): no disponible — el modo demo no registra estos datos.</p>
    </aside>
  );
}
