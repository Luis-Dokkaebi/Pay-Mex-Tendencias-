// Mejora 3 — Supplier Brain: verificación por evidencia, comparación por costo TOTAL
// puesto en México (no por precio publicado) y solicitudes de cotización con aprobación.
import { computeLandedCost, DEFAULT_ASSUMPTIONS, type Incoterm, type LandedCostInput } from './landedCost';

export type EvidenceType = 'licencia comercial' | 'auditoría de fábrica' | 'certificado de producto' | 'muestra evaluada' | 'referencias comerciales';
export type EvidenceStatus = 'verificado' | 'declarado' | 'pendiente';
export type Verification = 'no verificado' | 'verificación parcial' | 'verificado con documentos';

export interface SupplierEvidence {
  type: EvidenceType;
  status: EvidenceStatus;
  date: string | null;
  source: string;
}

export interface SupplierQuote {
  id: string;
  name: string;
  country: string;
  unitPriceUsd: number;
  moq: number;
  incoterm: Incoterm;
  productionDays: [number, number];
  risks: string[];
  validUntil: string;
  evidence: SupplierEvidence[];
}

/** "Verificado" solo con licencia verificada + auditoría o muestra verificada. Declaraciones no cuentan. */
export function verificationStatus(evidence: readonly SupplierEvidence[]): Verification {
  const ok = (t: EvidenceType) => evidence.some((e) => e.type === t && e.status === 'verificado');
  if (ok('licencia comercial') && (ok('auditoría de fábrica') || ok('muestra evaluada'))) return 'verificado con documentos';
  if (evidence.some((e) => e.status === 'verificado')) return 'verificación parcial';
  return 'no verificado';
}

export interface SupplierComparison {
  supplier: SupplierQuote;
  verification: Verification;
  orderQty: number;
  belowMoq: boolean;
  landedUnitMxn: number;
  landedTotalMxn: number;
  priceRank: number;
  landedRank: number;
  riskScore: number; // 0–1
  confidence: 'alta' | 'media' | 'baja';
  quoteExpired: boolean;
}

export interface CompareOptions {
  qty: number;
  asOf: string; // ISO date
  overrides?: Partial<Omit<LandedCostInput, 'unitPriceUsd' | 'qty' | 'incoterm'>>;
}

export function riskScore(s: SupplierQuote, v: Verification): number {
  const base = v === 'no verificado' ? 0.35 : v === 'verificación parcial' ? 0.18 : 0.05;
  return Math.min(1, Math.round((base + s.risks.length * 0.12) * 100) / 100);
}

export function compareSuppliers(suppliers: readonly SupplierQuote[], opts: CompareOptions): SupplierComparison[] {
  if (!(opts.qty > 0)) throw new Error('Cantidad inválida');
  const rows = suppliers.map((s) => {
    const verification = verificationStatus(s.evidence);
    const orderQty = Math.max(opts.qty, s.moq);
    const lc = computeLandedCost({ ...DEFAULT_ASSUMPTIONS, ...opts.overrides, unitPriceUsd: s.unitPriceUsd, qty: orderQty, incoterm: s.incoterm });
    const risk = riskScore(s, verification);
    return {
      supplier: s,
      verification,
      orderQty,
      belowMoq: opts.qty < s.moq,
      landedUnitMxn: lc.perUnitMxn,
      landedTotalMxn: lc.totalMxn,
      priceRank: 0,
      landedRank: 0,
      riskScore: risk,
      confidence: (risk < 0.2 ? 'alta' : risk < 0.45 ? 'media' : 'baja') as SupplierComparison['confidence'],
      quoteExpired: s.validUntil < opts.asOf,
    };
  });
  const byPrice = [...rows].sort((a, b) => a.supplier.unitPriceUsd - b.supplier.unitPriceUsd).map((r) => r.supplier.id);
  return rows
    .map((r) => ({ ...r, priceRank: byPrice.indexOf(r.supplier.id) + 1 }))
    .sort((a, b) => a.landedUnitMxn - b.landedUnitMxn)
    .map((r, i) => ({ ...r, landedRank: i + 1 }));
}

/** true si el proveedor más barato por precio publicado NO es el más barato puesto en México. */
export function cheapestPriceIsMisleading(rows: readonly SupplierComparison[]): boolean {
  return rows.length > 1 && rows[0].priceRank !== 1;
}

// ---------- Solicitud de cotización (RFQ) ----------

export type RfqStatus = 'borrador' | 'aprobada — envío pendiente (sin conector de proveedor)' | 'rechazada';

export interface RfqInput {
  productId: string;
  productName: string;
  supplierIds: string[];
  qty: number;
  specs: string;
  incoterm: Incoterm;
  destination: string;
  requester: string;
}

export interface Rfq extends RfqInput {
  id: string;
  createdAt: string;
  status: RfqStatus;
  approvedBy: string | null;
  decidedAt: string | null;
  log: string[];
}

export function createRfq(input: RfqInput, nowIso: string): Rfq {
  const specs = input.specs.trim();
  if (!input.supplierIds.length) throw new Error('Selecciona al menos un proveedor');
  if (!Number.isInteger(input.qty) || input.qty < 1 || input.qty > 1_000_000) throw new Error('Cantidad inválida (1 a 1,000,000)');
  if (specs.length < 10 || specs.length > 2000) throw new Error('Especificaciones: entre 10 y 2000 caracteres');
  if (!input.requester.trim()) throw new Error('Indica quién solicita');
  return {
    ...input,
    specs,
    id: `RFQ-${input.productId}-${nowIso.replace(/\D/g, '').slice(0, 14)}`,
    createdAt: nowIso,
    status: 'borrador',
    approvedBy: null,
    decidedAt: null,
    log: [`${nowIso} · borrador creado por ${input.requester}`],
  };
}

/** Requiere un aprobador humano. Aun aprobada, NO se envía: no existe conector de proveedor. */
export function decideRfq(rfq: Rfq, approver: string, approve: boolean, nowIso: string): Rfq {
  if (rfq.status !== 'borrador') throw new Error('Solo se decide un borrador');
  if (!approver.trim() || approver.startsWith('AG-')) throw new Error('La aprobación requiere una persona, no un agente');
  const status: RfqStatus = approve ? 'aprobada — envío pendiente (sin conector de proveedor)' : 'rechazada';
  return { ...rfq, status, approvedBy: approve ? approver : null, decidedAt: nowIso, log: [...rfq.log, `${nowIso} · ${status} por ${approver}`] };
}
