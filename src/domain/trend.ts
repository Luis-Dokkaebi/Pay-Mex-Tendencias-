// Trend Score heurístico y explicable (0–100). NO es una probabilidad calibrada.

export interface TrendSignals {
  mentionGrowthPct: number; // crecimiento semanal de menciones (%)
  purchaseIntentShare: number; // 0–1, proporción de comentarios con intención alta
  creatorDiversity: number; // nº de creadores distintos que lo mencionan
  searchGrowthPct: number; // crecimiento de búsquedas (%)
  marketplaceMomentum: number; // 0–1, avance en rankings de marketplace
  persistenceWeeks: number; // semanas consecutivas con señal
  saturation: number; // 0–1, mayor = peor
  marginPct: number; // margen estimado (%)
}

export interface Contribution {
  key: keyof TrendSignals;
  label: string;
  normalized: number; // 0–1
  weight: number;
  points: number; // aporte al score (puede ser negativo)
}

export interface TrendResult {
  score: number;
  contributions: Contribution[];
  disclaimer: string;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export const TREND_WEIGHTS: Record<keyof TrendSignals, { w: number; label: string; norm: (v: number) => number }> = {
  mentionGrowthPct: { w: 0.2, label: 'Crecimiento de menciones', norm: (v) => clamp01(v / 150) },
  purchaseIntentShare: { w: 0.2, label: 'Comentarios con intención de compra', norm: (v) => clamp01(v / 0.4) },
  creatorDiversity: { w: 0.12, label: 'Diversidad de creadores', norm: (v) => clamp01(v / 40) },
  searchGrowthPct: { w: 0.14, label: 'Crecimiento de búsquedas', norm: (v) => clamp01(v / 120) },
  marketplaceMomentum: { w: 0.1, label: 'Impulso en marketplaces', norm: clamp01 },
  persistenceWeeks: { w: 0.1, label: 'Persistencia de la señal', norm: (v) => clamp01(v / 6) },
  marginPct: { w: 0.14, label: 'Margen estimado', norm: (v) => clamp01(v / 50) },
  saturation: { w: -0.2, label: 'Saturación / competencia (penaliza)', norm: clamp01 },
};

export function trendScore(s: TrendSignals): TrendResult {
  const contributions = (Object.keys(TREND_WEIGHTS) as (keyof TrendSignals)[]).map((key) => {
    const { w, label, norm } = TREND_WEIGHTS[key];
    const normalized = norm(s[key]);
    return { key, label, normalized, weight: w, points: Math.round(normalized * w * 100 * 10) / 10 };
  });
  const raw = contributions.reduce((acc, c) => acc + c.points, 0);
  return {
    score: Math.round(Math.min(100, Math.max(0, raw))),
    contributions,
    disclaimer: 'Score heurístico explicable; no es probabilidad calibrada. Una tendencia no garantiza ventas.',
  };
}

export interface ForecastPoint {
  horizon: 7 | 14 | 30;
  mid: number; // índice de demanda (hoy = 100)
  low: number;
  high: number;
}

/** Pronóstico de índice de demanda con banda de incertidumbre creciente con el horizonte. */
export function forecast(score: number, seasonalFactor = 1): ForecastPoint[] {
  const drift = ((score - 50) / 50) * 0.35 * seasonalFactor; // crecimiento esperado a 30 días
  return ([7, 14, 30] as const).map((h) => {
    const mid = 100 * (1 + drift * (h / 30));
    const width = 6 + h * 0.9; // incertidumbre
    return { horizon: h, mid: Math.round(mid), low: Math.round(mid - width), high: Math.round(mid + width) };
  });
}
