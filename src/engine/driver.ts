// Planificador DEMO: genera eventos simulados respetando dependencias, concurrencia,
// reintentos acotados y aprobación humana. Determinista con semilla.
import { AGENTS, AGENT_BY_ID, outgoing, schedulingDeps } from '../data/agents';
import type { EngineEvent, RunState } from './types';
import { MAX_RETRIES } from './types';

export const MAX_CONCURRENCY = 7;
export const FAILURE_RATE = 0.07;

export type Rng = () => number;

/** PRNG mulberry32 determinista. */
export function seededRng(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const RESULT_TEMPLATES: Record<string, (n: number) => string> = {
  'AG-01': (n) => `${n * 40} señales normalizadas de 6 fuentes (simulado)`,
  'AG-02': (n) => `${n} tendencias TikTok con fecha/fuente (simulado)`,
  'AG-03': (n) => `${n} tendencias Instagram (simulado)`,
  'AG-06': (n) => `${n * 3} productos con precio de referencia MX (simulado)`,
  'AG-09': (n) => `${n + 4} creadores candidatos (simulado)`,
  'AG-12': (n) => `${n * 12} comentarios clasificados por intención (simulado)`,
  'AG-15': (n) => `${n + 3} productos canónicos resueltos (simulado)`,
  'AG-16': () => `6 productos con Trend Score explicable (simulado)`,
  'AG-18': () => `Pronósticos 7/14/30 días con bandas (simulado)`,
  'AG-19': () => `6 tesis generadas, 3 con evidencia sólida (simulado)`,
  'AG-21': (n) => `${n + 6} proveedores candidatos en CN/HK/VN (simulado)`,
  'AG-22': (n) => `${Math.max(2, n)} proveedores con verificación parcial (simulado)`,
  'AG-25': () => `Costo puesto en MX con 9 componentes y supuestos (simulado)`,
  'AG-27': () => `Plazos: 2 validados, 4 "por confirmar" (simulado)`,
  'AG-29': () => `Borrador de ficha listo — requiere aprobación para publicar`,
  'AG-30': () => `Oferta comercial preparada — requiere aprobación (sin cobro)`,
  'AG-31': () => `Dictamen: evidencias verificadas, 2 advertencias (simulado)`,
  'AG-32': () => `Modelo candidato v1.4 evaluado — despliegue requiere aprobación`,
};

export function resultFor(agentId: string, rng: Rng): string {
  const n = 3 + Math.floor(rng() * 9);
  const tpl = RESULT_TEMPLATES[agentId];
  return tpl ? tpl(n) : `${AGENT_BY_ID[agentId].outputs[0]} (${n} elementos, simulado)`;
}

function depsResolved(state: RunState, id: string): boolean {
  return schedulingDeps(id).every((d) => {
    const st = state.agents[d]?.status;
    return st === 'done' || st === 'error';
  });
}

/**
 * Calcula los eventos del siguiente tick. Pura: no modifica `state`.
 * `speed` escala la duración simulada de las tareas.
 */
export function planTick(state: RunState, now: number, rng: Rng, speed = 1): Omit<EngineEvent, 'seq' | 'runId'>[] {
  if (state.status === 'idle' || state.status === 'completed' || state.status === 'completed_with_errors') return [];
  const out: Omit<EngineEvent, 'seq' | 'runId'>[] = [];
  const workers = AGENTS.filter((a) => a.id !== 'AG-00');
  const orch = state.agents['AG-00'];

  if (orch.status === 'idle') {
    out.push({ ts: now, type: 'TASK_STARTED', agentId: 'AG-00', level: 'info', message: 'AG-00 descompone el objetivo en tareas', plannedMs: 0 });
    return out;
  }

  // 1) Finalizar tareas en ejecución
  workers.forEach((a) => {
    const rt = state.agents[a.id];
    if (rt.status !== 'running' || (rt.endsAt ?? 0) > now) return;
    const failed = rng() < FAILURE_RATE;
    if (failed) {
      if (rt.attempts <= MAX_RETRIES) {
        out.push({ ts: now, type: 'TASK_RETRY', agentId: a.id, level: 'warn', message: `${a.id} timeout de fuente — reintento ${rt.attempts}/${MAX_RETRIES} (idempotente)` });
      } else {
        out.push({ ts: now, type: 'TASK_FAILED', agentId: a.id, level: 'error', message: `${a.id} falló tras ${MAX_RETRIES} reintentos — dependientes continúan con datos parciales` });
      }
      return;
    }
    const result = resultFor(a.id, rng);
    const durationMs = now - (rt.startedAt ?? now);
    if (a.requiresApproval) {
      out.push({ ts: now, type: 'APPROVAL_REQUESTED', agentId: a.id, level: 'warn', message: `${a.id} ${a.name}: aprobación humana requerida`, result, durationMs });
      return;
    }
    out.push({ ts: now, type: 'TASK_COMPLETED', agentId: a.id, level: 'success', message: `${a.id} completó: ${result}`, result, durationMs });
    outgoing(a.id).forEach((edge) =>
      out.push({ ts: now, type: 'MESSAGE', agentId: a.id, edgeId: edge.id, level: 'info', message: `${edge.from} → ${edge.to} · ${edge.label}` }),
    );
  });

  // 2) Encolar tareas cuyas dependencias se resolvieron
  workers.forEach((a) => {
    if (state.agents[a.id].status === 'idle' && depsResolved(state, a.id)) {
      out.push({ ts: now, type: 'TASK_QUEUED', agentId: a.id, level: 'info', message: `AG-00 asigna ${a.id} ${a.name}` });
    }
  });

  // 3) Iniciar tareas en cola respetando concurrencia
  let running = workers.filter((a) => state.agents[a.id].status === 'running').length;
  workers.forEach((a) => {
    if (state.agents[a.id].status !== 'queued' || running >= MAX_CONCURRENCY) return;
    running += 1;
    const plannedMs = Math.round((1400 + rng() * 2600) / speed);
    out.push({ ts: now, type: 'TASK_STARTED', agentId: a.id, level: 'info', message: `${a.id} ejecutando`, plannedMs });
  });

  // 4) Cierre de la ejecución
  const allFinished = workers.every((a) => ['done', 'error'].includes(state.agents[a.id].status));
  if (allFinished && out.length === 0) {
    out.push({ ts: now, type: 'RUN_COMPLETED', agentId: 'AG-00', level: 'success', message: 'AG-00 consolidó resultados y cerró la ejecución', result: 'Resultados consolidados y auditados (demo)' });
  }
  return out;
}
