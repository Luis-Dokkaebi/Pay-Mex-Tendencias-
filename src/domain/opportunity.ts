// Mejora 2 — Pay Mex Opportunity Score (0–100), configurable y calibrable.
// Heurístico explicable con penalizaciones. NO es una probabilidad calibrada.

export interface OpportunityInputs {
  purchaseIntentShare: number; // 0–1, comentarios con intención alta
  mentionGrowthPct: number; // crecimiento semanal de menciones
  marginPct: number; // margen bruto estimado
  searchGrowthPct: number; // crecimiento de búsquedas
  marketplaceMomentum: number; // 0–1
  creatorQuality: number; // 0–1, calidad media de creadores (sin seguidores)
  creatorDiversity: number; // nº de creadores distintos
  persistenceWeeks: number;
  supplierViability: number; // 0–1, proveedores verificados y evidencia logística
}

export interface Penalties {
  saturation: number; // 0–1
  supplierRisk: number; // 0–1
  regulation: number; // 0–1
  quality: number; // 0–1
  logistics: number; // 0–1
}

export type FactorKey = 'intent' | 'growth' | 'profit' | 'demand' | 'creators' | 'persistence' | 'supply';
export type Weights = Record<FactorKey, number>;

export const DEFAULT_WEIGHTS: Weights = { intent: 20, growth: 20, profit: 15, demand: 15, creators: 10, persistence: 10, supply: 10 };

export const FACTOR_LABELS: Record<FactorKey, string> = {
  intent: 'Intención de compra observada',
  growth: 'Crecimiento de tendencia',
  profit: 'Rentabilidad potencial',
  demand: 'Demanda en marketplaces/búsquedas',
  creators: 'Calidad y diversidad de influencers',
  persistence: 'Persistencia de la tendencia',
  supply: 'Viabilidad de proveedores y logística',
};

export const PENALTY_META: Record<keyof Penalties, { max: number; label: string }> = {
  saturation: { max: 15, label: 'Saturación y competencia' },
  supplierRisk: { max: 10, label: 'Riesgo de proveedor' },
  regulation: { max: 10, label: 'Regulación (NOM, permisos)' },
  quality: { max: 8, label: 'Riesgo de calidad / devoluciones' },
  logistics: { max: 8, label: 'Riesgo logístico' },
};

const clamp01 = (x: number): number => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
const r1 = (x: number): number => Math.round(x * 10) / 10;

export function normalizeFactors(i: OpportunityInputs): Record<FactorKey, number> {
  return {
    intent: clamp01(i.purchaseIntentShare / 0.4),
    growth: clamp01(i.mentionGrowthPct / 150),
    profit: clamp01(i.marginPct / 50),
    demand: clamp01((clamp01(i.searchGrowthPct / 120) + clamp01(i.marketplaceMomentum)) / 2),
    creators: clamp01((clamp01(i.creatorQuality) + clamp01(i.creatorDiversity / 40)) / 2),
    persistence: clamp01(i.persistenceWeeks / 6),
    supply: clamp01(i.supplierViability),
  };
}

/** Valida y normaliza pesos para que sumen 100. Rechaza pesos negativos o suma cero. */
export function normalizeWeights(w: Weights): Weights {
  const keys = Object.keys(DEFAULT_WEIGHTS) as FactorKey[];
  if (keys.some((k) => !Number.isFinite(w[k]) || w[k] < 0)) throw new Error('Pesos inválidos: deben ser números ≥ 0');
  const total = keys.reduce((a, k) => a + w[k], 0);
  if (total <= 0) throw new Error('Pesos inválidos: la suma debe ser mayor que 0');
  return Object.fromEntries(keys.map((k) => [k, (w[k] / total) * 100])) as Weights;
}

export interface FactorContribution {
  key: FactorKey;
  label: string;
  normalized: number;
  weight: number;
  points: number;
}

export interface PenaltyLine {
  key: keyof Penalties;
  label: string;
  level: number;
  points: number;
}

export interface OpportunityResult {
  base: number;
  penaltyTotal: number;
  score: number;
  band: 'alta' | 'media' | 'baja';
  factors: FactorContribution[];
  penalties: PenaltyLine[];
  disclaimer: string;
}

export function opportunityScore(inputs: OpportunityInputs, penalties: Penalties, weights: Weights = DEFAULT_WEIGHTS): OpportunityResult {
  const w = normalizeWeights(weights);
  const norm = normalizeFactors(inputs);
  const factors = (Object.keys(w) as FactorKey[]).map((key) => ({
    key,
    label: FACTOR_LABELS[key],
    normalized: norm[key],
    weight: r1(w[key]),
    points: r1(norm[key] * w[key]),
  }));
  const pen = (Object.keys(PENALTY_META) as (keyof Penalties)[]).map((key) => ({
    key,
    label: PENALTY_META[key].label,
    level: clamp01(penalties[key]),
    points: -r1(clamp01(penalties[key]) * PENALTY_META[key].max),
  }));
  const base = r1(factors.reduce((a, f) => a + f.points, 0));
  const penaltyTotal = r1(pen.reduce((a, p) => a + p.points, 0));
  const score = Math.round(Math.min(100, Math.max(0, base + penaltyTotal)));
  return {
    base,
    penaltyTotal,
    score,
    band: score >= 70 ? 'alta' : score >= 50 ? 'media' : 'baja',
    factors,
    penalties: pen,
    disclaimer: 'Score heurístico configurable: no es una probabilidad estadística calibrada. Se calibrará con resultados reales (AG-32).',
  };
}

// ---------- series temporales: Holt (suavizado exponencial doble) ----------

export interface SeriesForecast {
  horizon: number;
  mid: number;
  low: number;
  high: number;
}

/** Pronóstico de menciones diarias con tendencia lineal amortiguada e intervalo ~90% que crece con el horizonte. */
export function holtForecast(series: readonly number[], horizons: readonly number[] = [7, 14, 30], alpha = 0.4, beta = 0.2, phi = 0.95): SeriesForecast[] {
  if (series.length < 3) throw new Error('Serie insuficiente: se requieren al menos 3 puntos');
  let level = series[0];
  let trend = series[1] - series[0];
  const residuals: number[] = [];
  for (let t = 1; t < series.length; t += 1) {
    const fitted = level + phi * trend;
    residuals.push(series[t] - fitted);
    const prevLevel = level;
    level = alpha * series[t] + (1 - alpha) * (prevLevel + phi * trend);
    trend = beta * (level - prevLevel) + (1 - beta) * phi * trend;
  }
  const sd = Math.sqrt(residuals.reduce((a, r) => a + r * r, 0) / residuals.length);
  return horizons.map((h) => {
    let damp = 0;
    for (let k = 1; k <= h; k += 1) damp += phi ** k;
    const mid = Math.max(0, level + damp * trend);
    const width = 1.645 * sd * Math.sqrt(h);
    return { horizon: h, mid: Math.round(mid), low: Math.max(0, Math.round(mid - width)), high: Math.round(mid + width) };
  });
}

// ---------- inferencia bayesiana (Beta-Binomial) ----------

function logGamma(z: number): number {
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  const x = z - 1;
  let a = c[0];
  for (let i = 1; i < g + 2; i += 1) a += c[i] / (x + i);
  const t = x + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

export interface BetaPosterior {
  alpha: number;
  beta: number;
  mean: number;
  low: number; // 5%
  high: number; // 95%
  probAbove: number; // P(tasa > umbral)
}

/** Actualiza la hipótesis "la tasa de intención supera el umbral" con k éxitos en n comentarios. */
export function betaUpdate(priorAlpha: number, priorBeta: number, successes: number, trials: number, threshold: number): BetaPosterior {
  if (priorAlpha <= 0 || priorBeta <= 0 || successes < 0 || trials < successes) throw new Error('Parámetros bayesianos inválidos');
  const a = priorAlpha + successes;
  const b = priorBeta + trials - successes;
  const lnB = logGamma(a) + logGamma(b) - logGamma(a + b);
  const steps = 4000;
  let cdf = 0;
  let low = 0;
  let high = 1;
  let above = 0;
  let lowSet = false;
  let highSet = false;
  for (let i = 0; i < steps; i += 1) {
    const x = (i + 0.5) / steps;
    const pdf = Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - lnB) / steps;
    cdf += pdf;
    if (!lowSet && cdf >= 0.05) {
      low = x;
      lowSet = true;
    }
    if (!highSet && cdf >= 0.95) {
      high = x;
      highSet = true;
    }
    if (x > threshold) above += pdf;
  }
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  return { alpha: a, beta: b, mean: r3(a / (a + b)), low: r3(low), high: r3(high), probAbove: r3(Math.min(1, above)) };
}

// ---------- catálogo honesto de modelos ----------

export interface ModelStatus {
  model: string;
  use: string;
  status: 'implementado' | 'requiere datos reales';
  where: string;
}

export const MODEL_CATALOG: readonly ModelStatus[] = [
  { model: 'Reglas léxicas de intención (es-MX)', use: 'Comentarios: intención, objeciones, quejas', status: 'implementado', where: 'src/domain/social.ts' },
  { model: 'NLP / Transformers', use: 'Clasificación de comentarios a escala', status: 'requiere datos reales', where: 'Necesita corpus etiquetado y backend con GPU/API' },
  { model: 'Holt (suavizado exponencial doble)', use: 'Pronóstico de menciones 7/14/30 días', status: 'implementado', where: 'src/domain/opportunity.ts' },
  { model: 'Inferencia bayesiana Beta-Binomial', use: 'Actualizar hipótesis de intención', status: 'implementado', where: 'src/domain/opportunity.ts' },
  { model: 'Detección de anomalías (z robusto)', use: 'Señales artificiales o picos atípicos', status: 'implementado', where: 'src/domain/social.ts' },
  { model: 'Monte Carlo', use: 'Escenarios de costo y margen', status: 'implementado', where: 'src/domain/profitability.ts' },
  { model: 'Regresión logística (candidato)', use: 'Clasificación éxito/fracaso para backtesting', status: 'implementado', where: 'src/domain/governance.ts' },
  { model: 'XGBoost / LightGBM', use: 'Clasificación con muchas señales', status: 'requiere datos reales', where: 'Pendiente de volumen histórico real' },
  { model: 'Clustering', use: 'Segmentación de audiencias y tiendas', status: 'requiere datos reales', where: 'Pendiente' },
  { model: 'Análisis de redes', use: 'Propagación de tendencias entre creadores', status: 'requiere datos reales', where: 'Pendiente de grafo real de interacciones' },
];
