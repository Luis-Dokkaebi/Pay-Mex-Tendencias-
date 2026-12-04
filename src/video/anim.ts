// Utilidades de animación por tiempo (segundos). Puras y deterministas: el mismo
// fotograma produce siempre la misma imagen, requisito para renderizar a MP4.

export const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x));

export const easeInOut = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
export const easeOut = (p: number): number => 1 - (1 - p) ** 3;

/** Interpola de `from` a `to` entre los segundos t0 y t1. */
export function tween(t: number, t0: number, t1: number, from = 0, to = 1, ease: (p: number) => number = easeInOut): number {
  const p = t1 <= t0 ? (t >= t1 ? 1 : 0) : clamp((t - t0) / (t1 - t0));
  return from + (to - from) * ease(p);
}

/** Aparece en [t0, t0+dur] y desaparece en [t1-dur, t1]. */
export function inOut(t: number, t0: number, t1: number, dur = 0.5): number {
  return Math.min(tween(t, t0, t0 + dur), 1 - tween(t, t1 - dur, t1));
}

/** Pulso suave 0..1 con periodo en segundos. */
export const pulse = (t: number, period = 1.6): number => 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / period);
