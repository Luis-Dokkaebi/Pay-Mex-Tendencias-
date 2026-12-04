import { describe, expect, test } from 'vitest';
import { AGENTS, EDGES, topologicalOrder, schedulingDeps } from '../data/agents';
import { applyEvent, createRun } from './reducer';
import { planTick, seededRng } from './driver';
import { metrics, pipeline } from './selectors';
import type { EngineEvent, RunState } from './types';

function dispatch(s: RunState, events: Omit<EngineEvent, 'seq' | 'runId'>[]): RunState {
  return events.reduce((acc, e) => applyEvent(acc, { ...e, seq: acc.seq + 1, runId: acc.runId }), s);
}

function runToEnd(approve: boolean, seed = 1): RunState {
  const rng = seededRng(seed);
  let now = 1_000_000;
  let s = createRun('r1', 'objetivo', now);
  s = dispatch(s, [{ ts: now, type: 'RUN_STARTED', level: 'info', message: 'start' }]);
  for (let i = 0; i < 4000 && s.status !== 'completed' && s.status !== 'completed_with_errors'; i += 1) {
    now += 250;
    s = dispatch(s, planTick(s, now, rng, 4));
    const pending = s.approvals.find((a) => a.state === 'pending');
    if (pending) s = dispatch(s, [{ ts: now, type: approve ? 'APPROVAL_GRANTED' : 'APPROVAL_REJECTED', agentId: pending.agentId, level: 'info', message: 'decisión' }]);
  }
  return s;
}

describe('grafo de agentes', () => {
  test('contiene exactamente 33 agentes AG-00 a AG-32 con IDs únicos', () => {
    expect(AGENTS).toHaveLength(33);
    expect(AGENTS.map((a) => a.id)).toEqual(Array.from({ length: 33 }, (_, i) => `AG-${String(i).padStart(2, '0')}`));
  });

  test('cada agente tiene ficha completa', () => {
    AGENTS.forEach((a) => {
      expect(a.purpose.length).toBeGreaterThan(10);
      expect(a.inputs.length).toBeGreaterThan(0);
      expect(a.processes.length).toBeGreaterThan(0);
      expect(a.outputs.length).toBeGreaterThan(0);
      expect(a.sources.length).toBeGreaterThan(0);
    });
  });

  test('todas las aristas referencian agentes existentes y todo agente está conectado', () => {
    const ids = new Set(AGENTS.map((a) => a.id));
    EDGES.forEach((e) => {
      expect(ids.has(e.from)).toBe(true);
      expect(ids.has(e.to)).toBe(true);
    });
    AGENTS.forEach((a) => expect(EDGES.some((e) => e.from === a.id || e.to === a.id)).toBe(true));
  });

  test('el subgrafo de ejecución es acíclico', () => {
    const order = topologicalOrder();
    expect(order).toHaveLength(33);
    AGENTS.forEach((a) => schedulingDeps(a.id).forEach((d) => expect(order.indexOf(d)).toBeLessThan(order.indexOf(a.id))));
  });
});

describe('motor de orquestación', () => {
  test('una ejecución con aprobaciones concedidas termina con los 33 agentes resueltos', () => {
    const s = runToEnd(true);
    expect(['completed', 'completed_with_errors']).toContain(s.status);
    Object.values(s.agents).forEach((a) => expect(['done', 'error']).toContain(a.status));
    expect(s.approvals.every((a) => a.state === 'granted')).toBe(true);
    expect(pipeline(s).at(-1)).toBe('done');
  });

  test('las acciones sensibles esperan aprobación humana y un rechazo no ejecuta la acción', () => {
    const s = runToEnd(false, 3);
    const ids = s.approvals.map((a) => a.agentId).sort();
    expect(ids).toEqual(expect.arrayContaining(['AG-29', 'AG-30']));
    expect(s.approvals.every((a) => a.state === 'rejected')).toBe(true);
    expect(s.agents['AG-30'].lastResult).toMatch(/NO ejecutada/);
    expect(metrics(s).ordersInProcess).toBe(0);
  });

  test('ningún agente inicia antes de que sus dependencias se resuelvan', () => {
    const s = runToEnd(true, 5);
    const started = new Map<string, number>();
    const finished = new Map<string, number>();
    s.events.forEach((e) => {
      if (e.type === 'TASK_STARTED' && e.agentId && !started.has(e.agentId)) started.set(e.agentId, e.seq);
      if ((e.type === 'TASK_COMPLETED' || e.type === 'APPROVAL_GRANTED' || e.type === 'TASK_FAILED') && e.agentId) finished.set(e.agentId, e.seq);
    });
    AGENTS.filter((a) => a.id !== 'AG-00').forEach((a) =>
      schedulingDeps(a.id).forEach((d) => {
        if (started.has(a.id) && finished.has(d)) expect(finished.get(d)!).toBeLessThan(started.get(a.id)!);
      }),
    );
  });

  test('los reintentos están acotados', () => {
    const s = runToEnd(true, 11);
    Object.values(s.agents).forEach((a) => expect(a.attempts).toBeLessThanOrEqual(3));
  });

  test('eventos duplicados o de otra ejecución se ignoran (idempotencia)', () => {
    let s = createRun('r1', 'x', 0);
    s = applyEvent(s, { seq: 1, ts: 0, runId: 'r1', type: 'RUN_STARTED', level: 'info', message: '' });
    const once = applyEvent(s, { seq: 2, ts: 1, runId: 'r1', type: 'MESSAGE', edgeId: 'e', level: 'info', message: '' });
    const twice = applyEvent(once, { seq: 2, ts: 1, runId: 'r1', type: 'MESSAGE', edgeId: 'e', level: 'info', message: '' });
    const foreign = applyEvent(once, { seq: 3, ts: 1, runId: 'otro', type: 'MESSAGE', edgeId: 'e', level: 'info', message: '' });
    expect(twice.messageCounts.e).toBe(1);
    expect(foreign).toBe(once);
  });

  test('el reductor no muta el estado previo', () => {
    const s = createRun('r1', 'x', 0);
    const snapshot = JSON.stringify(s);
    applyEvent(s, { seq: 1, ts: 0, runId: 'r1', type: 'TASK_QUEUED', agentId: 'AG-01', level: 'info', message: '' });
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});
