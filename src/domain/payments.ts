// Mejora 6 — Capa modular de pagos y divisas.
// Pay Mex NO es banco, transmisor de dinero, custodio ni emisor de stablecoins.
// Toda operación financiera depende de proveedores legalmente habilitados.

export const PAYMEX_FINANCIAL_ROLE =
  'Pay Mex orquesta, registra y concilia. No recibe, custodia ni transmite fondos: los cobros y pagos los ejecutan proveedores autorizados.';

export interface FxQuote {
  pair: 'USD/MXN';
  rate: number;
  asOf: string; // ISO
  source: string;
  kind: 'oficial (Banxico FIX)' | 'indicativo (demo)';
}

export interface Conversion {
  usd: number;
  mxnAtRate: number;
  spreadMxn: number;
  totalMxn: number;
  stale: boolean;
  ageHours: number;
}

export function convertUsdToMxn(usd: number, q: FxQuote, spreadRate: number, nowIso: string, maxAgeHours = 24): Conversion {
  if (!(usd >= 0) || !(q.rate > 0) || spreadRate < 0 || spreadRate > 0.2) throw new Error('Conversión inválida');
  const ageHours = Math.max(0, (Date.parse(nowIso) - Date.parse(q.asOf)) / 3_600_000);
  const mxnAtRate = usd * q.rate;
  const spreadMxn = mxnAtRate * spreadRate;
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return { usd, mxnAtRate: r2(mxnAtRate), spreadMxn: r2(spreadMxn), totalMxn: r2(mxnAtRate + spreadMxn), stale: ageHours > maxAgeHours, ageHours: Math.round(ageHours) };
}

export interface PaymentRail {
  id: string;
  name: string;
  optional: boolean;
  status: 'PLANEADA' | 'REQUIERE AUTORIZACIÓN';
  provider: string;
  note: string;
}

export const PAYMENT_RAILS: readonly PaymentRail[] = [
  { id: 'card', name: 'Tarjeta (cobro a cliente)', optional: false, status: 'PLANEADA', provider: 'Proveedor de pagos regulado — por definir', note: 'Sin contrato ni credenciales registrados' },
  { id: 'spei', name: 'SPEI / transferencia', optional: false, status: 'PLANEADA', provider: 'Institución autorizada — por definir', note: 'Sin contrato registrado' },
  { id: 'intl', name: 'Pago internacional a proveedor (USD)', optional: false, status: 'PLANEADA', provider: 'Proveedor de pagos transfronterizos regulado — por definir', note: 'Sin contrato registrado' },
  { id: 'stablecoin', name: 'Stablecoin (opcional, desacoplado)', optional: true, status: 'REQUIERE AUTORIZACIÓN', provider: 'Solo vía proveedor regulado', note: 'Pay Mex no emite ni custodia stablecoins' },
  { id: 'btc', name: 'Bitcoin (opcional, desacoplado)', optional: true, status: 'REQUIERE AUTORIZACIÓN', provider: 'Solo vía proveedor regulado', note: 'Riel opcional; el motor no depende de él' },
];

// ---------- conciliación ----------

export interface Order {
  id: string;
  reference: string;
  amountMxn: number;
}

export interface Payment {
  id: string;
  reference: string;
  amountMxn: number;
  rail: string;
  receivedAt: string;
}

export type ReconStatus = 'conciliado' | 'pago parcial' | 'sobrepago' | 'sin pago';

export interface ReconResult {
  orders: { order: Order; paidMxn: number; status: ReconStatus; paymentIds: string[] }[];
  unmatchedPayments: Payment[];
  duplicatesIgnored: string[];
}

/** Concilia por referencia. Pagos repetidos (mismo id) se ignoran: idempotencia. */
export function reconcile(orders: readonly Order[], payments: readonly Payment[], toleranceMxn = 1): ReconResult {
  const seen = new Set<string>();
  const duplicatesIgnored: string[] = [];
  const unique = payments.filter((p) => {
    if (seen.has(p.id)) {
      duplicatesIgnored.push(p.id);
      return false;
    }
    seen.add(p.id);
    return true;
  });
  const refs = new Set(orders.map((o) => o.reference));
  const result = orders.map((order) => {
    const matched = unique.filter((p) => p.reference === order.reference);
    const paidMxn = Math.round(matched.reduce((a, p) => a + p.amountMxn, 0) * 100) / 100;
    const diff = paidMxn - order.amountMxn;
    const status: ReconStatus = !matched.length ? 'sin pago' : Math.abs(diff) <= toleranceMxn ? 'conciliado' : diff < 0 ? 'pago parcial' : 'sobrepago';
    return { order, paidMxn, status, paymentIds: matched.map((p) => p.id) };
  });
  return { orders: result, unmatchedPayments: unique.filter((p) => !refs.has(p.reference)), duplicatesIgnored };
}
