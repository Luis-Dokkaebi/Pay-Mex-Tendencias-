// DATOS DEMO para operación (Mejora 6) y gobierno de modelos (Mejora 7).
// Registros FICTICIOS generados de forma determinista; no son resultados reales.
import { seededRng } from '../engine/driver';
import type { FxQuote, Order, Payment } from '../domain/payments';
import { IMPORT_DOSSIER_TEMPLATE, type DossierDoc } from '../domain/logistics';
import type { FeatureKey, OutcomeRecord, PredictionRecord, Registry } from '../domain/governance';

export const DEMO_FX: FxQuote = { pair: 'USD/MXN', rate: 18.0, asOf: '2026-12-03T12:00:00Z', source: 'Supuesto indicativo (sin conector)', kind: 'indicativo (demo)' };

export const DEMO_ORDERS: readonly Order[] = [
  { id: 'OC-1001', reference: 'PMX-1001', amountMxn: 42150 },
  { id: 'OC-1002', reference: 'PMX-1002', amountMxn: 18900 },
  { id: 'OC-1003', reference: 'PMX-1003', amountMxn: 7600 },
  { id: 'OC-1004', reference: 'PMX-1004', amountMxn: 12400 },
];

export const DEMO_PAYMENTS: readonly Payment[] = [
  { id: 'PAY-9001', reference: 'PMX-1001', amountMxn: 42150, rail: 'spei', receivedAt: '2026-12-01T10:12:00Z' },
  { id: 'PAY-9002', reference: 'PMX-1002', amountMxn: 9450, rail: 'card', receivedAt: '2026-12-01T11:40:00Z' },
  { id: 'PAY-9002', reference: 'PMX-1002', amountMxn: 9450, rail: 'card', receivedAt: '2026-12-01T11:40:00Z' },
  { id: 'PAY-9003', reference: 'PMX-1003', amountMxn: 7700, rail: 'spei', receivedAt: '2026-12-02T09:05:00Z' },
  { id: 'PAY-9004', reference: 'PMX-0999', amountMxn: 3100, rail: 'spei', receivedAt: '2026-12-02T16:22:00Z' },
];

export const DEMO_DOSSIER: readonly DossierDoc[] = IMPORT_DOSSIER_TEMPLATE.map((d, i) => ({
  ...d,
  status: i < 3 ? 'recibido' : d.name.startsWith('Certificado de origen') ? 'no aplica' : 'pendiente',
}));

// ---------- predicciones y resultados (demo) ----------

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
export const LOG_SIZE = 200;
/** Desde este índice empieza la ventana reciente (más saturación: drift). */
export const RECENT_FROM = 140;

function buildLog(): { predictions: PredictionRecord[]; outcomes: OutcomeRecord[] } {
  const rng = seededRng(2026);
  const predictions: PredictionRecord[] = [];
  const outcomes: OutcomeRecord[] = [];
  const start = Date.parse('2026-08-03T00:00:00Z');
  for (let i = 0; i < LOG_SIZE; i += 1) {
    const late = i >= RECENT_FROM; // ventana reciente con más saturación (drift)
    const f: Record<FeatureKey, number> = {
      intent: Math.round(rng() * 100) / 100,
      growth: Math.round(rng() * 100) / 100,
      margin: Math.round((0.2 + rng() * 0.8) * 100) / 100,
      creators: Math.round(rng() * 100) / 100,
      saturation: Math.round(Math.min(1, rng() * 0.7 + (late ? 0.2 : 0)) * 100) / 100,
    };
    // Modelo vigente trend-v1.2: sobrepondera crecimiento y diversidad de creadores.
    const prob = Math.round(sigmoid(-1.6 + 1.2 * f.intent + 2.0 * f.growth + 0.6 * f.margin + 1.2 * f.creators - 0.8 * f.saturation) * 100) / 100;
    // "Realidad" simulada: intención y margen importan; muchos creadores suele indicar saturación.
    const truth = sigmoid(-1.6 + 4.5 * f.intent + 0.3 * f.growth + 3.0 * f.margin - 2.0 * f.creators - 3.0 * f.saturation);
    const success = rng() < truth;
    const date = new Date(start + i * 0.55 * 86_400_000).toISOString().slice(0, 10);
    const predUnits = Math.round(60 + prob * 160);
    const predCost = Math.round(80 + rng() * 120);
    const id = `PRED-${String(i + 1).padStart(3, '0')}`;
    predictions.push({ id, date, modelVersion: 'trend-v1.2', productId: `demo-${(i % 7) + 1}`, prob, predUnits, predUnitCostMxn: predCost, features: f });
    const visits = Math.round(800 + rng() * 2400);
    const conv = success ? 0.022 + rng() * 0.02 : 0.006 + rng() * 0.012;
    const orders = Math.round(visits * conv);
    outcomes.push({
      predictionId: id,
      observedAt: new Date(Date.parse(date) + 30 * 86_400_000).toISOString().slice(0, 10),
      visits,
      conversions: orders,
      orders,
      units: Math.round(predUnits * (success ? 0.8 + rng() * 0.5 : 0.25 + rng() * 0.4)),
      marginPct: Math.round((success ? 0.22 + rng() * 0.18 : 0.04 + rng() * 0.15) * 100) / 100,
      cancellations: Math.round(orders * rng() * 0.06),
      returns: Math.round(orders * rng() * 0.08),
      realUnitCostMxn: Math.round(predCost * (0.92 + rng() * 0.22)),
      onTime: rng() < 0.78,
      success,
    });
  }
  return { predictions, outcomes };
}

export const LEARNING_RECORDS = buildLog();
export const BACKTEST_SPLIT = '2026-10-20';

export const INITIAL_REGISTRY: Registry = {
  production: 'trend-v1.2',
  previousProduction: null,
  models: [
    { version: 'trend-v1.2', state: 'producción', note: 'Heurístico vigente', backtestPassed: true, approvedBy: 'humano:direccion-producto (demo)' },
    { version: 'trend-v1.3', state: 'retirado', note: 'Drift en Belleza; revertido a v1.2', backtestPassed: true, approvedBy: 'humano:direccion-producto (demo)' },
    { version: 'trend-v1.4', state: 'candidato', note: 'Regresión logística sobre señales registradas', backtestPassed: null, approvedBy: null },
  ],
  audit: [
    { at: '2026-10-14', actor: 'humano:direccion-producto (demo)', action: 'desplegar', version: 'trend-v1.2', detail: 'Despliegue inicial' },
    { at: '2026-11-05', actor: 'humano:direccion-producto (demo)', action: 'desplegar', version: 'trend-v1.3', detail: 'Despliegue gradual' },
    { at: '2026-11-09', actor: 'humano:direccion-producto (demo)', action: 'rollback', version: 'trend-v1.3', detail: 'Drift en categoría Belleza; rollback a v1.2' },
  ],
};
