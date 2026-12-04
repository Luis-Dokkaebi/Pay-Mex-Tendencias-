// Geometría procedural del cerebro: hemisferios con circunvoluciones, cerebelo y tronco.
import * as THREE from 'three';
import type { LayerId } from '../data/agents';

export const BRAIN_PALETTE = ['#00e5ff', '#2f7bff', '#7c4dff', '#c13cff', '#ff2fa8', '#ff4d5e', '#ffb020'].map((c) => new THREE.Color(c));
const GREEN = new THREE.Color('#39ff88');

const HEMI_RADII = new THREE.Vector3(0.64, 0.8, 1.12);
const HEMI_OFFSET = 0.36;

/** Punto sobre la superficie de un hemisferio. u: azimut (0 = frente, +z), v: elevación. */
export function hemispherePoint(u: number, v: number, side: 1 | -1, gyri = true, scale = 1): THREE.Vector3 {
  const dx = Math.cos(v) * Math.sin(u);
  const dy = Math.sin(v);
  const dz = Math.cos(v) * Math.cos(u);
  let r = scale;
  if (gyri) r *= 1 + 0.045 * Math.sin(9 * u + 2 * side) * Math.sin(11 * v) + 0.025 * Math.sin(17 * u + 5 * v);
  const p = new THREE.Vector3(side * HEMI_OFFSET + dx * HEMI_RADII.x * r * side, dy * HEMI_RADII.y * r, dz * HEMI_RADII.z * r);
  // lado medial aplanado (fisura interhemisférica)
  if (side * p.x < 0.035) p.x = side * (0.035 + Math.abs(p.x) * 0.08);
  // base aplanada
  if (p.y < -0.32) p.y = -0.32 + (p.y + 0.32) * 0.55;
  // frente algo más estrecho
  p.x *= 0.9 + 0.1 * (1 - Math.max(0, p.z) / HEMI_RADII.z);
  return p;
}

const CEREBELLUM_C = new THREE.Vector3(0, -0.52, -0.72);
const CEREBELLUM_R = new THREE.Vector3(0.55, 0.26, 0.34);

export function cerebellumPoint(u: number, v: number, scale = 1): THREE.Vector3 {
  const ridge = 1 + 0.04 * Math.sin(v * 38);
  return new THREE.Vector3(
    CEREBELLUM_C.x + Math.cos(v) * Math.sin(u) * CEREBELLUM_R.x * scale * ridge,
    CEREBELLUM_C.y + Math.sin(v) * CEREBELLUM_R.y * scale * ridge,
    CEREBELLUM_C.z + Math.cos(v) * Math.cos(u) * CEREBELLUM_R.z * scale * ridge,
  );
}

export function colorFor(p: THREE.Vector3, rand: number): THREE.Color {
  if (rand < 0.035) return GREEN.clone();
  const t = THREE.MathUtils.clamp((1.15 - p.z) / 2.3 + (p.x > 0 ? 0.06 : -0.04), 0, 0.999);
  const f = t * (BRAIN_PALETTE.length - 1);
  const i = Math.floor(f);
  return BRAIN_PALETTE[i].clone().lerp(BRAIN_PALETTE[i + 1], f - i);
}

export interface BrainCloud {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  hubs: THREE.Vector3[];
}

export function buildBrainCloud(count: number, rng: () => number): BrainCloud {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const hubs: THREE.Vector3[] = [];
  for (let i = 0; i < count; i += 1) {
    const region = rng();
    let p: THREE.Vector3;
    if (region < 0.84) {
      const side: 1 | -1 = rng() < 0.5 ? 1 : -1;
      const u = rng() * Math.PI * 2;
      const v = Math.asin(rng() * 2 - 1);
      // capa superficial + algo de volumen interior
      p = hemispherePoint(u, v, side, true, rng() < 0.8 ? 1 : 0.55 + rng() * 0.4);
    } else if (region < 0.95) {
      p = cerebellumPoint(rng() * Math.PI * 2, Math.asin(rng() * 2 - 1), rng() < 0.85 ? 1 : 0.6);
    } else {
      const t = rng();
      const a = rng() * Math.PI * 2;
      p = new THREE.Vector3(Math.cos(a) * 0.12, -0.42 - t * 0.85, -0.3 - t * 0.12 + Math.sin(a) * 0.1);
    }
    positions.set([p.x, p.y, p.z], i * 3);
    const col = colorFor(p, rng());
    colors.set([col.r, col.g, col.b], i * 3);
    const isHub = rng() < 0.012;
    sizes[i] = isHub ? 26 + rng() * 18 : 4 + rng() * 7;
    phases[i] = rng() * Math.PI * 2;
    if (isHub || rng() < 0.08) hubs.push(p);
  }
  return { positions, colors, sizes, phases, hubs };
}

/** Fibras: conecta cada hub con sus vecinos cercanos. */
export function buildFibers(hubs: THREE.Vector3[], maxDist: number, k: number): { positions: Float32Array; colors: Float32Array } {
  const pos: number[] = [];
  const col: number[] = [];
  hubs.forEach((a, i) => {
    const near = hubs
      .map((b, j) => ({ j, d: a.distanceTo(b) }))
      .filter((x) => x.j !== i && x.d < maxDist)
      .sort((x, y) => x.d - y.d)
      .slice(0, k);
    near.forEach(({ j }) => {
      if (j < i) return;
      const b = hubs[j];
      const ca = colorFor(a, 1);
      const cb = colorFor(b, 1);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b);
    });
  });
  return { positions: new Float32Array(pos), colors: new Float32Array(col) };
}

const LAYER_REGION: Record<Exclude<LayerId, 'CORE' | 'E' | 'F'>, { u: [number, number]; v: [number, number] }> = {
  A: { u: [0.12, 0.75], v: [-0.15, 0.65] },
  B: { u: [0.55, 2.1], v: [0.85, 1.25] },
  C: { u: [1.15, 1.95], v: [-0.4, 0.15] },
  D: { u: [2.35, 3.0], v: [-0.05, 0.7] },
};

/** Posición estable del nodo de un agente según su capa y orden dentro de la capa. */
export function agentPosition(layer: LayerId, k: number, n: number): THREE.Vector3 {
  if (layer === 'CORE') return new THREE.Vector3(0, 0.12, 0.05);
  if (layer === 'F') return new THREE.Vector3(0, -0.72 - k * 0.3, -0.36 - k * 0.05);
  if (layer === 'E') {
    const u = -0.9 + (1.8 * k) / Math.max(1, n - 1) + Math.PI; // cara posterior del cerebelo
    return cerebellumPoint(u, k % 2 ? -0.2 : 0.35, 1.08);
  }
  const reg = LAYER_REGION[layer];
  const side: 1 | -1 = k % 2 === 0 ? 1 : -1;
  const half = Math.ceil(n / 2);
  const j = Math.floor(k / 2);
  const t = half > 1 ? j / (half - 1) : 0.5;
  const u = reg.u[0] + (reg.u[1] - reg.u[0]) * t;
  const v = reg.v[0] + (reg.v[1] - reg.v[0]) * ((j * 0.618 + 0.3 * (side > 0 ? 1 : 0)) % 1);
  return hemispherePoint(u, v, side, false, 1.06);
}
