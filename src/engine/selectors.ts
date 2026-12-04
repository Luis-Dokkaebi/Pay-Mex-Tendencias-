// Selectores derivados del estado de ejecución (pipeline, métricas, colaboración).
import { AGENT_BY_ID, EDGES, LAYERS, type LayerId } from '../data/agents';
import { countByStatus } from './reducer';
import type { RunState } from './types';

export type StageState = 'pending' | 'active' | 'done';

export const PIPELINE_STAGES = [
  'Objetivo recibido',
  'Descomposición',
  'Asignación',
  'Ejecución',
  'Agregación',
  'Validación',
  'Hipótesis / recomendación',
  'Aprobación humana',
  'Ejecución comercial autorizada',
  'Evaluación posterior',
] as const;

const st = (s: RunState, id: string) => s.agents[id]?.status ?? 'idle';
const isDone = (s: RunState, id: string) => ['done', 'error'].includes(st(s, id));

export function pipeline(s: RunState): StageState[] {
  if (s.status === 'idle') return PIPELINE_STAGES.map(() => 'pending');
  const counts = countByStatus(s);
  const anyAssigned = counts.queued + counts.running + counts.done + counts.error + counts.awaiting_approval > 1;
  const anyWorkerDone = Object.entries(s.agents).some(([id, a]) => id !== 'AG-00' && ['done', 'error'].includes(a.status));
  const approvalsPending = s.approvals.some((a) => a.state === 'pending');
  const approvalsResolved = s.approvals.length > 0 && !approvalsPending;
  const finished = s.status === 'completed' || s.status === 'completed_with_errors';

  const flags: [boolean, boolean][] = [
    // [done, active]
    [true, false],
    [anyAssigned, !anyAssigned],
    [anyWorkerDone, anyAssigned && !anyWorkerDone],
    [isDone(s, 'AG-16'), anyWorkerDone && !isDone(s, 'AG-16')],
    [isDone(s, 'AG-19'), isDone(s, 'AG-16') && !isDone(s, 'AG-19')],
    [isDone(s, 'AG-31'), st(s, 'AG-31') === 'running' || st(s, 'AG-31') === 'queued'],
    [isDone(s, 'AG-19') && isDone(s, 'AG-29'), isDone(s, 'AG-19') && !isDone(s, 'AG-29')],
    [approvalsResolved, approvalsPending],
    [approvalsResolved && s.approvals.some((a) => a.state === 'granted'), approvalsResolved && !finished],
    [finished, isDone(s, 'AG-31') && !finished],
  ];
  return flags.map(([done, active]) => (done ? 'done' : active ? 'active' : 'pending'));
}

export interface Metrics {
  active: number;
  total: number;
  queued: number;
  running: number;
  done: number;
  awaiting: number;
  errors: number;
  retries: number;
  avgResponseMs: number | null;
  messages: number;
  validationRate: number | null;
  opportunities: number;
  solidTheses: number;
  suppliersFound: number;
  suppliersVerified: number;
  quotesPending: number;
  ordersInProcess: number;
  health: 'óptima' | 'degradada' | 'inactiva';
}

export function metrics(s: RunState): Metrics {
  const c = countByStatus(s);
  const durations = Object.values(s.agents).map((a) => a.durationMs).filter((x): x is number => typeof x === 'number' && x > 0);
  const messages = Object.values(s.messageCounts).reduce((a, b) => a + b, 0);
  const validators = EDGES.filter((e) => e.type === 'validation');
  const validated = validators.filter((e) => (s.messageCounts[e.id] ?? 0) > 0).length;
  const doneOr = (id: string, n: number) => (isDone(s, id) ? n : 0);
  return {
    active: c.running,
    total: Object.keys(s.agents).length,
    queued: c.queued,
    running: c.running,
    done: c.done,
    awaiting: c.awaiting_approval,
    errors: c.error,
    retries: s.retries,
    avgResponseMs: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    messages,
    validationRate: s.status === 'idle' ? null : validated / validators.length,
    opportunities: doneOr('AG-16', 6),
    solidTheses: doneOr('AG-19', 3),
    suppliersFound: doneOr('AG-21', 9),
    suppliersVerified: doneOr('AG-22', 4),
    quotesPending: s.approvals.filter((a) => a.state === 'pending').length,
    ordersInProcess: s.approvals.filter((a) => a.state === 'granted' && a.agentId === 'AG-30').length,
    health: s.status === 'idle' ? 'inactiva' : c.error > 0 ? 'degradada' : 'óptima',
  };
}

/** Matriz capa→capa de mensajes intercambiados. */
export function collaborationMatrix(s: RunState): { layers: LayerId[]; cells: number[][] } {
  const layers = Object.keys(LAYERS) as LayerId[];
  const cells = layers.map(() => layers.map(() => 0));
  EDGES.forEach((e) => {
    const n = s.messageCounts[e.id] ?? 0;
    if (!n) return;
    const i = layers.indexOf(AGENT_BY_ID[e.from].layer);
    const j = layers.indexOf(AGENT_BY_ID[e.to].layer);
    cells[i][j] += n;
  });
  return { layers, cells };
}
