// Mejora 7 — Cerebro autoevaluativo con gobierno: registro de predicciones
// versionadas, resultados observados, drift, utilidad de señales, entrenamiento
// aislado, backtesting fuera de muestra, aprobación humana y rollback auditado.
import { averagePrecision, brier, mae, prf, rmse } from './learning';

export type FeatureKey = 'intent' | 'growth' | 'margin' | 'creators' | 'saturation';
export const FEATURE_LABEL: Record<FeatureKey, string> = {
  intent: 'Intención en comentarios',
  growth: 'Crecimiento de menciones',
  margin: 'Margen estimado',
  creators: 'Diversidad de creadores',
  saturation: 'Saturación',
};

export interface PredictionRecord {
  id: string;
  date: string; // ISO date
  modelVersion: string;
  productId: string;
  prob: number; // probabilidad de "éxito" según el modelo vigente
  predUnits: number;
  predUnitCostMxn: number;
  features: Record<FeatureKey, number>; // normalizadas 0–1
}

export interface OutcomeRecord {
  predictionId: string;
  observedAt: string;
  visits: number;
  conversions: number;
  orders: number;
  units: number;
  marginPct: number;
  cancellations: number;
  returns: number;
  realUnitCostMxn: number;
  onTime: boolean;
  success: boolean; // criterio registrado: margen ≥ 20% y conversión ≥ 2%
}

export interface Evaluation {
  n: number;
  precision: number;
  recall: number;
  f1: number;
  prAuc: number;
  brier: number;
  maeUnits: number;
  rmseUnits: number;
  conversionRate: number;
  avgMarginPct: number;
  costErrorPct: number; // MAPE costo estimado vs real
  onTimeRate: number;
  returnRate: number;
  cancelRate: number;
}

const r3 = (x: number): number => Math.round(x * 1000) / 1000;

export function joinRecords(preds: readonly PredictionRecord[], outcomes: readonly OutcomeRecord[]): { p: PredictionRecord; o: OutcomeRecord }[] {
  const byId = new Map(outcomes.map((o) => [o.predictionId, o]));
  return preds.filter((p) => byId.has(p.id)).map((p) => ({ p, o: byId.get(p.id)! }));
}

export function evaluate(pairs: readonly { p: PredictionRecord; o: OutcomeRecord }[], probs: readonly number[] = pairs.map((x) => x.p.prob), threshold = 0.5): Evaluation {
  if (!pairs.length) throw new Error('Sin resultados observados para evaluar');
  const actual = pairs.map((x) => x.o.success);
  const { precision, recall, f1 } = prf(probs.map((p) => p >= threshold), actual);
  const sum = (f: (x: { p: PredictionRecord; o: OutcomeRecord }) => number) => pairs.reduce((a, x) => a + f(x), 0);
  const visits = sum((x) => x.o.visits);
  const orders = sum((x) => x.o.orders);
  return {
    n: pairs.length,
    precision: r3(precision),
    recall: r3(recall),
    f1: r3(f1),
    prAuc: r3(averagePrecision([...probs], actual)),
    brier: r3(brier([...probs], actual)),
    maeUnits: r3(mae(pairs.map((x) => x.p.predUnits), pairs.map((x) => x.o.units))),
    rmseUnits: r3(rmse(pairs.map((x) => x.p.predUnits), pairs.map((x) => x.o.units))),
    conversionRate: r3(visits ? sum((x) => x.o.conversions) / visits : 0),
    avgMarginPct: r3(sum((x) => x.o.marginPct) / pairs.length),
    costErrorPct: r3(sum((x) => Math.abs(x.p.predUnitCostMxn - x.o.realUnitCostMxn) / x.o.realUnitCostMxn) / pairs.length),
    onTimeRate: r3(pairs.filter((x) => x.o.onTime).length / pairs.length),
    returnRate: r3(orders ? sum((x) => x.o.returns) / orders : 0),
    cancelRate: r3(orders ? sum((x) => x.o.cancellations) / orders : 0),
  };
}

// ---------- drift ----------

/** Population Stability Index entre dos distribuciones en [0,1]. */
export function psi(expected: readonly number[], actual: readonly number[], bins = 5): number {
  if (!expected.length || !actual.length) throw new Error('PSI requiere datos en ambas ventanas');
  const hist = (xs: readonly number[]) => {
    const h = new Array(bins).fill(0);
    xs.forEach((x) => {
      h[Math.min(bins - 1, Math.max(0, Math.floor(x * bins)))] += 1;
    });
    return h.map((c) => Math.max(c / xs.length, 1e-4));
  };
  const e = hist(expected);
  const a = hist(actual);
  return r3(e.reduce((acc, ei, i) => acc + (a[i] - ei) * Math.log(a[i] / ei), 0));
}

export function driftLevel(value: number): 'estable' | 'moderado' | 'significativo' {
  return value < 0.1 ? 'estable' : value < 0.25 ? 'moderado' : 'significativo';
}

export function driftReport(reference: readonly PredictionRecord[], recent: readonly PredictionRecord[]): { feature: FeatureKey; label: string; psi: number; level: ReturnType<typeof driftLevel> }[] {
  return (Object.keys(FEATURE_LABEL) as FeatureKey[]).map((feature) => {
    const v = psi(reference.map((r) => r.features[feature]), recent.map((r) => r.features[feature]));
    return { feature, label: FEATURE_LABEL[feature], psi: v, level: driftLevel(v) };
  });
}

// ---------- utilidad de señales ----------

export function signalUsefulness(pairs: readonly { p: PredictionRecord; o: OutcomeRecord }[]): { feature: FeatureKey; label: string; effect: number; verdict: 'útil' | 'débil' | 'engañosa' }[] {
  return (Object.keys(FEATURE_LABEL) as FeatureKey[])
    .map((feature) => {
      const pos = pairs.filter((x) => x.o.success).map((x) => x.p.features[feature]);
      const neg = pairs.filter((x) => !x.o.success).map((x) => x.p.features[feature]);
      const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
      const all = [...pos, ...neg];
      const m = mean(all);
      const sd = Math.sqrt(mean(all.map((v) => (v - m) ** 2))) || 1;
      const effect = r3((mean(pos) - mean(neg)) / sd);
      // Saturación se espera negativa: se evalúa en sentido inverso.
      const signed = feature === 'saturation' ? -effect : effect;
      const verdict: 'útil' | 'débil' | 'engañosa' = signed > 0.3 ? 'útil' : signed < -0.15 ? 'engañosa' : 'débil';
      return { feature, label: FEATURE_LABEL[feature], effect, verdict };
    })
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
}

// ---------- modelo candidato: regresión logística (entrenamiento aislado) ----------

export interface LogisticModel {
  weights: Record<FeatureKey, number>;
  bias: number;
}

const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));

export function predictLogistic(m: LogisticModel, f: Record<FeatureKey, number>): number {
  return sigmoid(m.bias + (Object.keys(m.weights) as FeatureKey[]).reduce((a, k) => a + m.weights[k] * f[k], 0));
}

export function trainLogistic(pairs: readonly { p: PredictionRecord; o: OutcomeRecord }[], epochs = 3000, lr = 1, l2 = 0.005): LogisticModel {
  const keys = Object.keys(FEATURE_LABEL) as FeatureKey[];
  let w = Object.fromEntries(keys.map((k) => [k, 0])) as Record<FeatureKey, number>;
  let b = 0;
  const n = pairs.length || 1;
  for (let e = 0; e < epochs; e += 1) {
    const grad = Object.fromEntries(keys.map((k) => [k, 0])) as Record<FeatureKey, number>;
    let gb = 0;
    pairs.forEach(({ p, o }) => {
      const err = predictLogistic({ weights: w, bias: b }, p.features) - (o.success ? 1 : 0);
      keys.forEach((k) => {
        grad[k] += err * p.features[k];
      });
      gb += err;
    });
    w = Object.fromEntries(keys.map((k) => [k, w[k] - lr * (grad[k] / n + l2 * w[k])])) as Record<FeatureKey, number>;
    b -= lr * (gb / n);
  }
  return { weights: Object.fromEntries(keys.map((k) => [k, r3(w[k])])) as Record<FeatureKey, number>, bias: r3(b) };
}

export interface BacktestResult {
  splitDate: string;
  trainN: number;
  testN: number;
  champion: Evaluation;
  challenger: Evaluation;
  model: LogisticModel;
  passed: boolean;
  reason: string;
}

/** Entrena con datos anteriores a splitDate y evalúa SOLO fuera de muestra (posteriores). */
export function backtest(pairs: readonly { p: PredictionRecord; o: OutcomeRecord }[], splitDate: string): BacktestResult {
  const train = pairs.filter((x) => x.p.date < splitDate);
  const test = pairs.filter((x) => x.p.date >= splitDate);
  if (train.length < 6 || test.length < 4) throw new Error('Datos insuficientes para backtesting fuera de muestra');
  const model = trainLogistic(train);
  const champion = evaluate(test);
  const challenger = evaluate(test, test.map((x) => predictLogistic(model, x.p.features)));
  const passed = challenger.brier <= champion.brier && challenger.prAuc >= champion.prAuc - 0.02;
  return {
    splitDate,
    trainN: train.length,
    testN: test.length,
    champion,
    challenger,
    model,
    passed,
    reason: passed
      ? `Candidato mejora Brier (${challenger.brier} ≤ ${champion.brier}) sin perder PR-AUC`
      : `Candidato no supera al vigente (Brier ${challenger.brier} vs ${champion.brier}; PR-AUC ${challenger.prAuc} vs ${champion.prAuc})`,
  };
}

// ---------- registro de modelos con compuertas ----------

export type ModelState = 'candidato' | 'entrenado (aislado)' | 'validado' | 'rechazado' | 'aprobado' | 'producción' | 'retirado';

export interface ModelVersion {
  version: string;
  state: ModelState;
  note: string;
  backtestPassed: boolean | null;
  approvedBy: string | null;
}

export interface AuditEntry {
  at: string;
  actor: string;
  action: string;
  version: string;
  detail: string;
}

export interface Registry {
  models: ModelVersion[];
  production: string;
  previousProduction: string | null;
  audit: AuditEntry[];
}

export type GovAction = 'entrenar' | 'backtest' | 'aprobar' | 'desplegar' | 'rollback';

export class GovernanceError extends Error {}

const isHuman = (actor: string): boolean => actor.startsWith('humano:');

/**
 * Máquina de estados con compuertas. Ningún agente puede aprobarse a sí mismo;
 * no se despliega sin backtest aprobado y aprobación humana; el rollback restaura la versión previa.
 */
export function govern(reg: Registry, action: GovAction, version: string, actor: string, at: string, detail = '', backtestPassed?: boolean): Registry {
  const model = reg.models.find((m) => m.version === version);
  if (!model) throw new GovernanceError(`Versión ${version} inexistente`);
  const set = (patch: Partial<ModelVersion>) => reg.models.map((m) => (m.version === version ? { ...m, ...patch } : m));
  const log = (d: string): AuditEntry[] => [...reg.audit, { at, actor, action, version, detail: d }];
  switch (action) {
    case 'entrenar':
      if (model.state !== 'candidato') throw new GovernanceError('Solo se entrena un candidato');
      return { ...reg, models: set({ state: 'entrenado (aislado)' }), audit: log(detail || 'Entrenado en entorno aislado (sin acceso a producción)') };
    case 'backtest':
      if (model.state !== 'entrenado (aislado)') throw new GovernanceError('Backtest requiere un modelo entrenado');
      if (backtestPassed === undefined) throw new GovernanceError('Falta resultado del backtest');
      return { ...reg, models: set({ state: backtestPassed ? 'validado' : 'rechazado', backtestPassed }), audit: log(detail) };
    case 'aprobar':
      if (!isHuman(actor)) throw new GovernanceError('Auto-modificación bloqueada: la aprobación requiere una persona');
      if (model.state !== 'validado' || !model.backtestPassed) throw new GovernanceError('No se aprueba sin backtest fuera de muestra superado');
      return { ...reg, models: set({ state: 'aprobado', approvedBy: actor }), audit: log(detail || 'Aprobado para despliegue') };
    case 'desplegar': {
      if (model.state !== 'aprobado' || !model.approvedBy) throw new GovernanceError('No se despliega sin aprobación humana');
      const models = reg.models.map((m) => (m.version === version ? { ...m, state: 'producción' as ModelState } : m.version === reg.production ? { ...m, state: 'retirado' as ModelState, note: `${m.note} · reemplazado por ${version}` } : m));
      return { models, production: version, previousProduction: reg.production, audit: log(detail || `Desplegado; versión previa ${reg.production} disponible para rollback`) };
    }
    case 'rollback': {
      if (version !== reg.production || !reg.previousProduction) throw new GovernanceError('No hay versión previa para revertir');
      const prev = reg.previousProduction;
      const models = reg.models.map((m) => (m.version === version ? { ...m, state: 'retirado' as ModelState, note: `${m.note} · revertido` } : m.version === prev ? { ...m, state: 'producción' as ModelState } : m));
      return { models, production: prev, previousProduction: null, audit: log(detail || `Rollback a ${prev}`) };
    }
  }
}
