// Modelo de datos del motor de orquestación (independiente de la UI).

export type AgentStatus = 'idle' | 'queued' | 'running' | 'awaiting_approval' | 'done' | 'error';
export type RunStatus = 'idle' | 'running' | 'awaiting_approval' | 'completed' | 'completed_with_errors';
export type EventLevel = 'info' | 'success' | 'warn' | 'error';

export const STATUS_LABEL: Record<AgentStatus, string> = {
  idle: 'Inactivo',
  queued: 'En cola',
  running: 'Ejecutando',
  awaiting_approval: 'Esperando aprobación',
  done: 'Completado',
  error: 'Error',
};

export const STATUS_COLOR: Record<AgentStatus, string> = {
  idle: '#64748b',
  queued: '#60a5fa',
  running: '#22d3ee',
  awaiting_approval: '#ffb020',
  done: '#34f5a0',
  error: '#ff4d5e',
};

export type EngineEventType =
  | 'RUN_STARTED'
  | 'TASK_QUEUED'
  | 'TASK_STARTED'
  | 'TASK_COMPLETED'
  | 'TASK_FAILED'
  | 'TASK_RETRY'
  | 'MESSAGE'
  | 'APPROVAL_REQUESTED'
  | 'APPROVAL_GRANTED'
  | 'APPROVAL_REJECTED'
  | 'RUN_COMPLETED';

export interface EngineEvent {
  seq: number;
  ts: number;
  runId: string;
  type: EngineEventType;
  level: EventLevel;
  message: string;
  agentId?: string;
  edgeId?: string;
  durationMs?: number;
  plannedMs?: number;
  result?: string;
}

export interface AgentHistoryEntry {
  runId: string;
  status: AgentStatus;
  at: number;
  note: string;
}

export interface AgentRuntime {
  status: AgentStatus;
  attempts: number;
  startedAt?: number;
  endsAt?: number;
  finishedAt?: number;
  durationMs?: number;
  lastResult?: string;
  warnings: string[];
  errors: string[];
  history: AgentHistoryEntry[];
}

export interface Approval {
  id: string;
  agentId: string;
  title: string;
  requestedAt: number;
  state: 'pending' | 'granted' | 'rejected';
}

export interface Evidence {
  id: string;
  agentId: string;
  at: number;
  text: string;
  quality: 'alta' | 'media' | 'baja';
}

export interface RunState {
  runId: string;
  objective: string;
  status: RunStatus;
  startedAt: number;
  finishedAt?: number;
  seq: number;
  agents: Record<string, AgentRuntime>;
  events: EngineEvent[];
  messageCounts: Record<string, number>;
  approvals: Approval[];
  evidence: Evidence[];
  retries: number;
}

export const MAX_EVENTS = 400;
export const MAX_RETRIES = 2;
