// Ranking transparente de creadores: NO usa seguidores como criterio.

export interface CreatorSignals {
  topicalRelevance: number; // 0–1
  interactionQuality: number; // 0–1
  detectedIntent: number; // 0–1
  consistency: number; // 0–1
}

export const CREATOR_WEIGHTS: Record<keyof CreatorSignals, { w: number; label: string }> = {
  topicalRelevance: { w: 0.35, label: 'Relevancia temática' },
  interactionQuality: { w: 0.25, label: 'Calidad de interacción' },
  detectedIntent: { w: 0.25, label: 'Intención de compra detectada' },
  consistency: { w: 0.15, label: 'Consistencia' },
};

export function creatorScore(s: CreatorSignals): number {
  const raw = (Object.keys(CREATOR_WEIGHTS) as (keyof CreatorSignals)[]).reduce(
    (acc, k) => acc + Math.min(1, Math.max(0, s[k])) * CREATOR_WEIGHTS[k].w,
    0,
  );
  return Math.round(raw * 100);
}

export function rankCreators<T extends { signals: CreatorSignals }>(list: readonly T[]): (T & { score: number })[] {
  return [...list].map((c) => ({ ...c, score: creatorScore(c.signals) })).sort((a, b) => b.score - a.score);
}
