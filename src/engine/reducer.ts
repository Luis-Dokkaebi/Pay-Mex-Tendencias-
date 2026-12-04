// Reductor puro: (estado, evento) → nuevo estado. Sin mutaciones.
import { AGENTS, AGENT_BY_ID } from '../data/agents';
import type { AgentRuntime, AgentStatus, EngineEvent, RunState } from './types';
import { MAX_EVENTS } from './types';

export function emptyRuntime(): AgentRuntime {
  return { status: 'idle', attempts: 0, warnings: [], errors: [], history: [] };
}

export function createRun(runId: string, objective: string, now: number, prev?: RunState): RunState {
  const agents = Object.fromEntries(
    AGENTS.map((a) => [a.id, { ...emptyRuntime(), history: prev?.agents[a.id]?.history ?? [] }]),
  );
  return {
    runId,
    objective,
    status: 'idle',
    startedAt: now,
    seq: 0,
    agents,
    events: [],
    messageCounts: {},
    approvals: [],
    evidence: [],
    retries: 0,
  };
}

function patchAgent(state: RunState, id: string, patch: Partial<AgentRuntime>, note?: string, at?: number): RunState {
  const cur = state.agents[id] ?? emptyRuntime();
  const status: AgentStatus = patch.status ?? cur.status;
  const history =
    note !== undefined
      ? [...cur.history, { runId: state.runId, status, at: at ?? Date.now(), note }].slice(-30)
      : cur.history;
  return { ...state, agents: { ...state.agents, [id]: { ...cur, ...patch, history } } };
}

function appendEvent(state: RunState, ev: EngineEvent): RunState {
  const events = [...state.events, ev];
  return { ...state, seq: Math.max(state.seq, ev.seq), events: events.length > MAX_EVENTS ? events.slice(-MAX_EVENTS) : events };
}

export function applyEvent(state: RunState, ev: EngineEvent): RunState {
  if (ev.runId !== state.runId) return state; // eventos de otra ejecución: ignorados (idempotencia)
  if (ev.seq <= state.seq && ev.seq !== 0) return state; // evento duplicado/fuera de orden
  let s = appendEvent(state, ev);
  const id = ev.agentId;
  const a = id ? s.agents[id] : undefined;

  switch (ev.type) {
    case 'RUN_STARTED':
      return { ...s, status: 'running', startedAt: ev.ts };
    case 'TASK_QUEUED':
      return id ? patchAgent(s, id, { status: 'queued' }, 'En cola', ev.ts) : s;
    case 'TASK_STARTED':
      return id && a
        ? patchAgent(s, id, { status: 'running', attempts: a.attempts + 1, startedAt: ev.ts, endsAt: ev.ts + (ev.plannedMs ?? 0) }, `Inicio intento ${a.attempts + 1}`, ev.ts)
        : s;
    case 'TASK_COMPLETED': {
      if (!id || !a) return s;
      s = patchAgent(s, id, { status: 'done', finishedAt: ev.ts, durationMs: ev.durationMs, lastResult: ev.result }, ev.result ?? 'Completado', ev.ts);
      const agent = AGENT_BY_ID[id];
      return {
        ...s,
        evidence: [
          ...s.evidence,
          { id: `${s.runId}:${id}`, agentId: id, at: ev.ts, text: `${agent.outputs[0]} — ${ev.result ?? ''}`, quality: (['alta', 'media', 'baja'] as const)[agent.index % 3] },
        ].slice(-60),
      };
    }
    case 'TASK_FAILED':
      return id && a
        ? patchAgent(s, id, { status: 'error', errors: [...a.errors, ev.message].slice(-10) }, ev.message, ev.ts)
        : s;
    case 'TASK_RETRY':
      return id && a
        ? { ...patchAgent(s, id, { status: 'queued', warnings: [...a.warnings, ev.message].slice(-10) }, 'Reintento programado', ev.ts), retries: s.retries + 1 }
        : s;
    case 'MESSAGE':
      return ev.edgeId ? { ...s, messageCounts: { ...s.messageCounts, [ev.edgeId]: (s.messageCounts[ev.edgeId] ?? 0) + 1 } } : s;
    case 'APPROVAL_REQUESTED': {
      if (!id) return s;
      s = patchAgent(s, id, { status: 'awaiting_approval', lastResult: ev.result }, 'Requiere aprobación humana', ev.ts);
      const approvalId = `${s.runId}:${id}`;
      if (s.approvals.some((x) => x.id === approvalId)) return s;
      return { ...s, status: 'awaiting_approval', approvals: [...s.approvals, { id: approvalId, agentId: id, title: ev.message, requestedAt: ev.ts, state: 'pending' }] };
    }
    case 'APPROVAL_GRANTED':
    case 'APPROVAL_REJECTED': {
      if (!id) return s;
      const granted = ev.type === 'APPROVAL_GRANTED';
      const approvals = s.approvals.map((x) => (x.agentId === id && x.state === 'pending' ? { ...x, state: granted ? ('granted' as const) : ('rejected' as const) } : x));
      s = patchAgent(
        { ...s, approvals },
        id,
        { status: 'done', finishedAt: ev.ts, lastResult: granted ? `${a?.lastResult ?? ''} · aprobado por humano` : 'Rechazado por humano — acción NO ejecutada', warnings: granted ? a?.warnings ?? [] : [...(a?.warnings ?? []), 'Rechazado por humano'] },
        granted ? 'Aprobado por humano' : 'Rechazado por humano',
        ev.ts,
      );
      const stillPending = approvals.some((x) => x.state === 'pending');
      return { ...s, status: stillPending ? 'awaiting_approval' : 'running' };
    }
    case 'RUN_COMPLETED': {
      const hasErrors = Object.values(s.agents).some((x) => x.status === 'error');
      return patchAgent({ ...s, status: hasErrors ? 'completed_with_errors' : 'completed', finishedAt: ev.ts }, 'AG-00', { status: 'done', finishedAt: ev.ts, lastResult: ev.result }, 'Ejecución consolidada', ev.ts);
    }
    default:
      return s;
  }
}

export function countByStatus(state: RunState): Record<AgentStatus, number> {
  const c: Record<AgentStatus, number> = { idle: 0, queued: 0, running: 0, awaiting_approval: 0, done: 0, error: 0 };
  Object.values(state.agents).forEach((x) => (c[x.status] += 1));
  return c;
}
