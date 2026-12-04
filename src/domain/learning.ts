// Métricas de evaluación para aprendizaje controlado.

export interface Confusion {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export function confusion(pred: boolean[], actual: boolean[]): Confusion {
  if (pred.length !== actual.length) throw new Error('Longitudes distintas');
  return pred.reduce<Confusion>(
    (c, p, i) => {
      const a = actual[i];
      if (p && a) return { ...c, tp: c.tp + 1 };
      if (p && !a) return { ...c, fp: c.fp + 1 };
      if (!p && a) return { ...c, fn: c.fn + 1 };
      return { ...c, tn: c.tn + 1 };
    },
    { tp: 0, fp: 0, fn: 0, tn: 0 },
  );
}

export function prf(pred: boolean[], actual: boolean[]): { precision: number; recall: number; f1: number } {
  const c = confusion(pred, actual);
  const precision = c.tp + c.fp ? c.tp / (c.tp + c.fp) : 0;
  const recall = c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { precision, recall, f1 };
}

/** PR-AUC como Average Precision. */
export function averagePrecision(scores: number[], actual: boolean[]): number {
  const positives = actual.filter(Boolean).length;
  if (!positives) return 0;
  const order = scores.map((s, i) => ({ s, a: actual[i] })).sort((x, y) => y.s - x.s);
  let tp = 0;
  let sum = 0;
  order.forEach((o, k) => {
    if (o.a) {
      tp += 1;
      sum += tp / (k + 1);
    }
  });
  return sum / positives;
}

export function brier(probs: number[], outcomes: boolean[]): number {
  return probs.reduce((acc, p, i) => acc + (p - (outcomes[i] ? 1 : 0)) ** 2, 0) / probs.length;
}

/** Expected Calibration Error con bins uniformes. */
export function ece(probs: number[], outcomes: boolean[], bins = 5): number {
  const n = probs.length;
  let total = 0;
  for (let b = 0; b < bins; b += 1) {
    const lo = b / bins;
    const hi = (b + 1) / bins;
    const idx = probs.map((p, i) => ({ p, i })).filter(({ p }) => (b === bins - 1 ? p >= lo && p <= hi : p >= lo && p < hi));
    if (!idx.length) continue;
    const conf = idx.reduce((a, x) => a + x.p, 0) / idx.length;
    const acc = idx.reduce((a, x) => a + (outcomes[x.i] ? 1 : 0), 0) / idx.length;
    total += (idx.length / n) * Math.abs(acc - conf);
  }
  return total;
}

export function mae(pred: number[], actual: number[]): number {
  return pred.reduce((a, p, i) => a + Math.abs(p - actual[i]), 0) / pred.length;
}

export function rmse(pred: number[], actual: number[]): number {
  return Math.sqrt(pred.reduce((a, p, i) => a + (p - actual[i]) ** 2, 0) / pred.length);
}
