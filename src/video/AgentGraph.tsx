// Grafo 2D de los 33 agentes reales (src/data/agents.ts) para el video.
// Núcleo al centro y una corona por capa; se iluminan capas y agentes por escena.
import { AGENTS, EDGES, LAYERS, type LayerId } from '../data/agents';
import { pulse } from './anim';

const RING_LAYERS: LayerId[] = ['A', 'B', 'C', 'D', 'E', 'F'];
const INNER_R = 280;
const OUTER_R = 420;
const SECTOR_DEG = 360 / RING_LAYERS.length;
const GAP_DEG = 7;

interface Point { x: number; y: number; ux: number; uy: number; outer: boolean }

function layout(): Record<string, Point> {
  const pos: Record<string, Point> = {};
  AGENTS.filter((a) => a.layer === 'CORE').forEach((a) => { pos[a.id] = { x: 500, y: 500, ux: 0, uy: -1, outer: false }; });
  RING_LAYERS.forEach((layer, li) => {
    const members = AGENTS.filter((a) => a.layer === layer);
    const start = -90 + li * SECTOR_DEG + GAP_DEG / 2;
    const span = SECTOR_DEG - GAP_DEG;
    members.forEach((a, i) => {
      const deg = start + ((i + 0.5) / members.length) * span;
      const r = i % 2 === 0 ? INNER_R : OUTER_R;
      const rad = (deg * Math.PI) / 180;
      pos[a.id] = { x: 500 + r * Math.cos(rad), y: 500 + r * Math.sin(rad), ux: Math.cos(rad), uy: Math.sin(rad), outer: r === OUTER_R };
    });
  });
  return pos;
}

const POS = layout();
const LAYER_OF: Record<string, LayerId> = Object.fromEntries(AGENTS.map((a) => [a.id, a.layer]));

export interface AgentGraphProps {
  t: number;
  /** Capas iluminadas con su intensidad 0..1. */
  lit: Partial<Record<LayerId, number>>;
  /** Agentes resaltados (pulso y etiqueta en blanco). */
  focus?: string[];
  size: number;
  x: number;
  y: number;
  opacity?: number;
}

export function AgentGraph({ t, lit, focus = [], size, x, y, opacity = 1 }: AgentGraphProps) {
  const glow = (id: string) => lit[LAYER_OF[id]] ?? 0;
  return (
    <svg className="graph" viewBox="0 0 1000 1000" style={{ left: x, top: y, width: size, height: size, opacity }} aria-label="Grafo de 33 agentes">
      <defs>
        <radialGradient id="core-glow"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#06B6D4" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="500" cy="500" r="470" fill="none" stroke="rgba(6,182,212,0.12)" strokeWidth="2" />
      {EDGES.map((e, i) => {
        const a = POS[e.from];
        const b = POS[e.to];
        if (!a || !b) return null;
        const g = Math.max(glow(e.from), glow(e.to));
        const color = LAYERS[LAYER_OF[e.from]].color;
        const k = (t * 0.45 + i * 0.137) % 1;
        return (
          <g key={e.id}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeOpacity={0.08 + 0.5 * g} strokeWidth={1 + 2 * g} />
            {g > 0.2 && <circle cx={a.x + (b.x - a.x) * k} cy={a.y + (b.y - a.y) * k} r={4 + 2 * g} fill="#ffffff" opacity={g} />}
          </g>
        );
      })}
      <circle cx="500" cy="500" r={70 + 14 * pulse(t, 2.2)} fill="url(#core-glow)" opacity={0.35 + 0.5 * (lit.CORE ?? 0.4)} />
      {AGENTS.map((a) => {
        const p = POS[a.id];
        const g = glow(a.id);
        const isFocus = focus.includes(a.id);
        const color = LAYERS[a.layer].color;
        const r = a.layer === 'CORE' ? 26 : 13 + 7 * g + (isFocus ? 6 * pulse(t, 1.4) : 0);
        return (
          <g key={a.id}>
            {g > 0.1 && <circle cx={p.x} cy={p.y} r={r * 2.4} fill={color} opacity={0.18 * g} />}
            <circle cx={p.x} cy={p.y} r={r} fill={a.layer === 'CORE' ? '#ffffff' : color} opacity={0.35 + 0.65 * Math.max(g, a.layer === 'CORE' ? 1 : 0)} />
            {(g > 0.5 || a.layer === 'CORE') && (() => {
              // Etiqueta radial: hacia afuera en la corona exterior, hacia adentro en la interior.
              const dir = a.layer === 'CORE' ? 1 : p.outer ? 1 : -1;
              const off = a.layer === 'CORE' ? r + 22 : r + 24;
              return (
                <text x={p.x + p.ux * off * dir} y={p.y + p.uy * off * dir} textAnchor="middle" dominantBaseline="middle" className={`g-id${p.outer || a.layer === 'CORE' ? '' : ' inner'}`} fill={isFocus ? '#ffffff' : color} opacity={Math.max(g, a.layer === 'CORE' ? 1 : 0)}>{a.id}</text>
              );
            })()}
          </g>
        );
      })}
    </svg>
  );
}
