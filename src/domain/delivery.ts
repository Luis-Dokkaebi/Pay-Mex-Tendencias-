// Validador de promesa de entrega: "menor a 30 días" solo con evidencia completa.

export interface DeliveryEvidence {
  inventoryOrCapacity: boolean;
  preparationConfirmed: boolean;
  routeConfirmed: boolean;
  logisticsDataCurrent: boolean;
  customsPlanned: boolean;
  lastMileConfirmed: boolean;
}

export interface DeliveryLeg {
  name: string;
  minDays: number;
  maxDays: number;
}

export interface DeliveryValidation {
  minDays: number;
  maxDays: number;
  under30Claim: boolean;
  label: string;
  missing: string[];
}

export const EVIDENCE_LABELS: Record<keyof DeliveryEvidence, string> = {
  inventoryOrCapacity: 'Inventario o capacidad confirmada',
  preparationConfirmed: 'Tiempo de preparación confirmado',
  routeConfirmed: 'Ruta y transportista confirmados',
  logisticsDataCurrent: 'Datos logísticos vigentes',
  customsPlanned: 'Despacho aduanero planificado',
  lastMileConfirmed: 'Última milla confirmada',
};

export const TIMELINE_STEPS = ['Cotización', 'Aprobación', 'Pago', 'Preparación', 'Salida', 'Transporte', 'Aduana', 'Última milla', 'Entrega'] as const;

export function validateDelivery(evidence: DeliveryEvidence, legs: DeliveryLeg[]): DeliveryValidation {
  const minDays = legs.reduce((a, l) => a + l.minDays, 0);
  const maxDays = legs.reduce((a, l) => a + l.maxDays, 0);
  const missing = (Object.keys(EVIDENCE_LABELS) as (keyof DeliveryEvidence)[]).filter((k) => !evidence[k]).map((k) => EVIDENCE_LABELS[k]);
  const under30Claim = missing.length === 0 && maxDays < 30;
  const label = under30Claim
    ? `Entrega estimada menor a 30 días (${minDays}–${maxDays} días)`
    : `${minDays}–${maxDays} días · por confirmar`;
  return { minDays, maxDays, under30Claim, label, missing };
}
