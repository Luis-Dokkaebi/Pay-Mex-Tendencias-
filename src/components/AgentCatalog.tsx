import { useState } from 'react';
import { AGENTS, LAYERS, incoming, outgoing, type LayerId } from '../data/agents';
import { STATUS_COLOR, STATUS_LABEL, type RunState } from '../engine/types';

interface AgentCatalogProps {
  state: RunState;
  onOpen: (id: string) => void;
}

export function AgentCatalog({ state, onOpen }: AgentCatalogProps) {
  const [q, setQ] = useState('');
  const [layer, setLayer] = useState<LayerId | 'ALL'>('ALL');
  const needle = q.trim().toLowerCase();
  const list = AGENTS.filter((a) => (layer === 'ALL' || a.layer === layer) && (!needle || `${a.id} ${a.name} ${a.purpose}`.toLowerCase().includes(needle)));
  return (
    <div className="view">
      <header className="view-head">
        <h2>Catálogo de agentes <span className="muted">({AGENTS.length}: AG-00 a AG-32)</span></h2>
      </header>
      <div className="filters row wrap gap">
        <input type="search" placeholder="Buscar agente…" value={q} onChange={(e) => setQ(e.target.value.slice(0, 80))} aria-label="Buscar agente" />
        <select value={layer} onChange={(e) => setLayer(e.target.value as LayerId | 'ALL')} aria-label="Filtrar por capa">
          <option value="ALL">Todas las capas</option>
          {(Object.keys(LAYERS) as LayerId[]).map((l) => <option key={l} value={l}>{LAYERS[l].name}</option>)}
        </select>
      </div>
      <div className="catalog">
        {list.map((a) => {
          const st = state.agents[a.id]?.status ?? 'idle';
          return (
            <button type="button" key={a.id} className="cat-item" onClick={() => onOpen(a.id)} style={{ ['--c' as string]: LAYERS[a.layer].color }}>
              <span className="mono cat-id">{a.id}</span>
              <span className="cat-name">{a.name}</span>
              <span className="tiny muted cat-purpose">{a.purpose}</span>
              <span className="tiny cat-foot">
                <span style={{ color: STATUS_COLOR[st] }}>● {STATUS_LABEL[st]}</span> · {incoming(a.id).length} entradas · {outgoing(a.id).length} salidas{a.requiresApproval ? ' · requiere aprobación' : ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
