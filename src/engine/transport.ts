// Transporte de orquestación: separa la UI de la fuente de eventos.
// DemoTransport simula eventos en el navegador. RealTransport es el punto de
// integración con un backend (SSE/WebSocket) — pendiente, no conectado.
import { applyEvent, createRun } from './reducer';
import { planTick, seededRng, type Rng } from './driver';
import type { EngineEvent, RunState } from './types';
import { clientKey } from '../data/client';

export type Listener = (state: RunState) => void;

export interface OrchestratorTransport {
  readonly mode: 'demo' | 'real';
  getState(): RunState;
  start(objective: string): void;
  approve(agentId: string): void;
  reject(agentId: string): void;
  setSpeed(speed: number): void;
  subscribe(fn: Listener): () => void;
  dispose(): void;
}

const STORAGE_KEY = clientKey('paymex.state.v1');
const RUNS_KEY = clientKey('paymex.runs.v1');
const TICK_MS = 250;

export interface RunSummary {
  runId: string;
  objective: string;
  startedAt: string;
  finishedAt: string;
  status: string;
  retries: number;
}

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadRunHistory(): RunSummary[] {
  const raw = safeStorage()?.getItem(RUNS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RunSummary[]).slice(-20) : [];
  } catch {
    return [];
  }
}

function isRunState(x: unknown): x is RunState {
  return !!x && typeof x === 'object' && 'runId' in x && 'agents' in x && 'events' in x;
}

export class DemoTransport implements OrchestratorTransport {
  readonly mode = 'demo' as const;
  private state: RunState;
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private rng: Rng;
  private speed = 1;
  private runCounter = 0;

  constructor(seed = 20261204, restore = true) {
    this.rng = seededRng(seed);
    const raw = restore ? safeStorage()?.getItem(STORAGE_KEY) : null;
    let restored: RunState | null = null;
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        restored = isRunState(parsed) ? parsed : null;
      } catch {
        restored = null;
      }
    }
    this.state = restored ?? createRun('run-0', '—', Date.now());
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  getState(): RunState {
    return this.state;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setSpeed(speed: number): void {
    this.speed = Math.min(4, Math.max(0.25, speed));
  }

  start(objective: string): void {
    const clean = objective.trim().slice(0, 240) || 'Detectar productos en tendencia para México esta semana';
    this.runCounter += 1;
    const now = Date.now();
    const runId = `run-${now.toString(36)}-${this.runCounter}`;
    this.state = createRun(runId, clean, now, this.state);
    this.dispatch([{ ts: now, type: 'RUN_STARTED', level: 'info', message: `Objetivo recibido: "${clean}"` }]);
  }

  approve(agentId: string): void {
    this.decide(agentId, true);
  }

  reject(agentId: string): void {
    this.decide(agentId, false);
  }

  private decide(agentId: string, granted: boolean): void {
    const pending = this.state.approvals.some((a) => a.agentId === agentId && a.state === 'pending');
    if (!pending) return; // idempotente: doble clic no duplica
    const now = Date.now();
    const events: Omit<EngineEvent, 'seq' | 'runId'>[] = [
      {
        ts: now,
        type: granted ? 'APPROVAL_GRANTED' : 'APPROVAL_REJECTED',
        agentId,
        level: granted ? 'success' : 'warn',
        message: granted ? `Aprobación humana concedida a ${agentId}` : `Aprobación rechazada para ${agentId} — acción no ejecutada`,
      },
    ];
    this.dispatch(events);
  }

  private tick(): void {
    const events = planTick(this.state, Date.now(), this.rng, this.speed);
    if (events.length) this.dispatch(events);
  }

  private dispatch(events: Omit<EngineEvent, 'seq' | 'runId'>[]): void {
    let s = this.state;
    events.forEach((e) => {
      s = applyEvent(s, { ...e, seq: s.seq + 1, runId: s.runId });
    });
    const wasOpen = this.state.status !== 'completed' && this.state.status !== 'completed_with_errors';
    this.state = s;
    this.persist(wasOpen && (s.status === 'completed' || s.status === 'completed_with_errors'));
    this.listeners.forEach((fn) => fn(s));
  }

  private persist(finished: boolean): void {
    const store = safeStorage();
    if (!store) return;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(this.state));
      if (finished) {
        const runs = loadRunHistory();
        const s = this.state;
        runs.push({
          runId: s.runId,
          objective: s.objective,
          startedAt: new Date(s.startedAt).toISOString(),
          finishedAt: new Date(s.finishedAt ?? Date.now()).toISOString(),
          status: s.status,
          retries: s.retries,
        });
        store.setItem(RUNS_KEY, JSON.stringify(runs.slice(-20)));
      }
    } catch {
      // Cuota llena o modo privado: el estado sigue en memoria.
    }
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.listeners.clear();
  }
}
