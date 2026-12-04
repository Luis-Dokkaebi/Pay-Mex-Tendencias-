// Mejora 6 — Flujo operativo de importación con estado, fecha, evidencia,
// responsable y excepciones por etapa. Inmutable: cada acción devuelve un envío nuevo.

export const SHIPMENT_STAGES = [
  'Cotización',
  'Aprobación',
  'Pago',
  'Producción/preparación',
  'Recolección',
  'Transporte internacional',
  'Aduana',
  'Transporte nacional',
  'Entrega',
] as const;

export type StageName = (typeof SHIPMENT_STAGES)[number];
export type StageStatus = 'pendiente' | 'en curso' | 'completada' | 'excepción';

export interface StageRecord {
  stage: StageName;
  status: StageStatus;
  date: string | null;
  evidence: string | null;
  responsible: string | null;
  exceptions: string[];
}

export interface Shipment {
  id: string;
  productName: string;
  stages: StageRecord[];
}

export function createShipment(id: string, productName: string): Shipment {
  return {
    id,
    productName,
    stages: SHIPMENT_STAGES.map((stage, i) => ({ stage, status: i === 0 ? 'en curso' : 'pendiente', date: null, evidence: null, responsible: null, exceptions: [] })),
  };
}

export function currentStageIndex(s: Shipment): number {
  const i = s.stages.findIndex((x) => x.status !== 'completada');
  return i === -1 ? s.stages.length : i;
}

export interface CompleteInput {
  date: string;
  evidence: string;
  responsible: string;
}

/**
 * Completa la etapa actual. Reglas: orden estricto, evidencia y responsable obligatorios,
 * la Aprobación la firma una persona (no un agente) y no se cierra una etapa con excepción abierta.
 */
export function completeStage(s: Shipment, input: CompleteInput): Shipment {
  const idx = currentStageIndex(s);
  if (idx >= s.stages.length) throw new Error('El envío ya fue entregado');
  const cur = s.stages[idx];
  if (cur.status === 'excepción') throw new Error(`Resuelve la excepción de "${cur.stage}" antes de continuar`);
  if (input.evidence.trim().length < 3) throw new Error('Se requiere evidencia');
  if (!input.responsible.trim()) throw new Error('Se requiere responsable');
  if (cur.stage === 'Aprobación' && input.responsible.trim().startsWith('AG-')) throw new Error('La aprobación requiere una persona, no un agente');
  const stages = s.stages.map((st, i): StageRecord => {
    if (i === idx) return { ...st, status: 'completada', date: input.date, evidence: input.evidence.trim(), responsible: input.responsible.trim() };
    if (i === idx + 1) return { ...st, status: 'en curso' };
    return st;
  });
  return { ...s, stages };
}

export function raiseException(s: Shipment, text: string): Shipment {
  const idx = currentStageIndex(s);
  if (idx >= s.stages.length || !text.trim()) return s;
  return { ...s, stages: s.stages.map((st, i) => (i === idx ? { ...st, status: 'excepción', exceptions: [...st.exceptions, text.trim()] } : st)) };
}

export function resolveException(s: Shipment): Shipment {
  const idx = currentStageIndex(s);
  if (idx >= s.stages.length || s.stages[idx].status !== 'excepción') return s;
  return { ...s, stages: s.stages.map((st, i) => (i === idx ? { ...st, status: 'en curso' } : st)) };
}

// ---------- expediente documental ----------

export interface DossierDoc {
  name: string;
  required: 'siempre' | 'si aplica';
  owner: 'proveedor' | 'importador' | 'agente aduanal' | 'transportista';
  status: 'recibido' | 'pendiente' | 'no aplica';
}

export const IMPORT_DOSSIER_TEMPLATE: readonly Omit<DossierDoc, 'status'>[] = [
  { name: 'Factura comercial', required: 'siempre', owner: 'proveedor' },
  { name: 'Lista de empaque', required: 'siempre', owner: 'proveedor' },
  { name: 'Conocimiento de embarque (BL) / guía aérea (AWB)', required: 'siempre', owner: 'transportista' },
  { name: 'Inscripción en Padrón de Importadores', required: 'siempre', owner: 'importador' },
  { name: 'Clasificación arancelaria (fracción)', required: 'siempre', owner: 'agente aduanal' },
  { name: 'Pedimento de importación', required: 'siempre', owner: 'agente aduanal' },
  { name: 'Certificado de origen (trato preferencial)', required: 'si aplica', owner: 'proveedor' },
  { name: 'Cumplimiento NOM / etiquetado', required: 'si aplica', owner: 'importador' },
  { name: 'Documentación de baterías (UN38.3 / MSDS)', required: 'si aplica', owner: 'proveedor' },
];

export function dossierCompleteness(docs: readonly DossierDoc[]): { required: number; received: number; pct: number; blocking: string[] } {
  const applicable = docs.filter((d) => d.status !== 'no aplica');
  const received = applicable.filter((d) => d.status === 'recibido').length;
  return {
    required: applicable.length,
    received,
    pct: applicable.length ? Math.round((received / applicable.length) * 100) : 100,
    blocking: applicable.filter((d) => d.status === 'pendiente' && d.required === 'siempre').map((d) => d.name),
  };
}
