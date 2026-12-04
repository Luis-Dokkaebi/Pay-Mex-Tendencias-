import { useState } from 'react';
import { CREATORS, DEMO_LABEL, PRODUCTS, type Creator, type Platform } from '../data/demo';
import { CREATOR_WEIGHTS, rankCreators } from '../domain/influencers';
import { DemoBadge, Tag } from './Panel';
import { EntityResolutionTable, InfluencerProfile } from './InfluencerProfile';

const ALL = 'todas';

export function InfluencersView({ selected, onOpen }: { selected?: string; onOpen: (handle?: string) => void }) {
  const [platform, setPlatform] = useState<Platform | typeof ALL>(ALL);
  const [category, setCategory] = useState(ALL);
  const [period, setPeriod] = useState<Creator['period'] | typeof ALL>(ALL);
  const [growth, setGrowth] = useState<Creator['growth'] | typeof ALL>(ALL);
  const [minIntent, setMinIntent] = useState(0);
  const [quality, setQuality] = useState<Creator['evidenceQuality'] | typeof ALL>(ALL);
  const categories = [...new Set(CREATORS.map((c) => c.category))];
  const list = rankCreators(CREATORS).filter(
    (c) =>
      (platform === ALL || c.platform === platform) &&
      (category === ALL || c.category === category) &&
      (period === ALL || c.period === period) &&
      (growth === ALL || c.growth === growth) &&
      (quality === ALL || c.evidenceQuality === quality) &&
      c.intentShare >= minIntent,
  );
  return (
    <div className="view">
      <header className="view-head">
        <h2>Top influencers <DemoBadge text={DEMO_LABEL} /></h2>
        <p className="muted small">
          Criterios transparentes: {Object.values(CREATOR_WEIGHTS).map((w) => `${w.label} ${Math.round(w.w * 100)}%`).join(' · ')}. Los seguidores NO son criterio. Perfiles y publicaciones FICTICIOS: no se atribuyen recomendaciones a personas reales.
        </p>
      </header>
      <div className="filters row wrap gap">
        <label>Mercado <select disabled><option>México</option></select></label>
        <label>Plataforma <select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}><option value={ALL}>Todas</option>{['TikTok', 'Instagram', 'YouTube', 'Facebook'].map((p) => <option key={p}>{p}</option>)}</select></label>
        <label>Categoría <select value={category} onChange={(e) => setCategory(e.target.value)}><option value={ALL}>Todas</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Periodo <select value={period} onChange={(e) => setPeriod(e.target.value as Creator['period'])}><option value={ALL}>Semana/mes</option><option value="semana">Semana</option><option value="mes">Mes</option></select></label>
        <label>Crecimiento <select value={growth} onChange={(e) => setGrowth(e.target.value as Creator['growth'])}><option value={ALL}>Todos</option><option value="alto">Alto</option><option value="medio">Medio</option><option value="bajo">Bajo</option></select></label>
        <label>Intención ≥ <input type="range" min={0} max={0.4} step={0.05} value={minIntent} onChange={(e) => setMinIntent(Number(e.target.value))} /> {Math.round(minIntent * 100)}%</label>
        <label>Calidad de evidencia <select value={quality} onChange={(e) => setQuality(e.target.value as Creator['evidenceQuality'])}><option value={ALL}>Todas</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option></select></label>
      </div>
      <div className="creator-grid">
        {list.length === 0 && <p className="muted">Ningún creador cumple los filtros.</p>}
        {list.map((c, i) => {
          const product = PRODUCTS.find((p) => p.id === c.productId);
          return (
            <article key={c.handle} className="creator-card">
              <header className="row gap">
                <span className="rank">#{i + 1}</span>
                <div className="grow">
                  <h3 className="mono">{c.handle}</h3>
                  <p className="tiny muted">{c.platform} · {c.category} · {c.market}</p>
                </div>
                <div className="score-ring" style={{ ['--s' as string]: c.score }}><b>{c.score}</b><span>score</span></div>
              </header>
              <dl className="pc-facts">
                <dt>Origen</dt><dd>{c.originPost} · {c.postDate}</dd>
                <dt>Producto</dt><dd>{product ? `${product.emoji} ${product.name}` : '—'}</dd>
                <dt>Engagement</dt><dd>{(c.engagementRate * 100).toFixed(1)}% <span className="tiny muted">(métrica consultada {c.metricsAsOf})</span></dd>
                <dt>Intención de compra</dt><dd>{Math.round(c.intentShare * 100)}% <span className="tiny muted">(separada del engagement)</span></dd>
                <dt>Comentarios</dt><dd>{c.commentSummary}</dd>
                <dt>Contenido</dt><dd><Tag tone={c.sponsored === 'orgánico' ? 'ok' : c.sponsored === 'no determinable' ? 'muted' : 'warn'}>{c.sponsored}</Tag></dd>
                <dt>Confianza</dt><dd><Tag tone={c.confidence === 'alta' ? 'ok' : c.confidence === 'media' ? 'warn' : 'err'}>{c.confidence}</Tag> · evidencia {c.evidenceQuality}</dd>
              </dl>
              <div className="signal-bars">
                {(Object.keys(CREATOR_WEIGHTS) as (keyof typeof CREATOR_WEIGHTS)[]).map((k) => (
                  <div key={k} className="flow-bar"><span className="tiny">{CREATOR_WEIGHTS[k].label}</span><div className="bar"><i style={{ width: `${c.signals[k] * 100}%` }} /></div></div>
                ))}
              </div>
              <p className="tiny muted">Limitaciones: {c.limitations}</p>
              <button type="button" className="btn small" onClick={() => onOpen(c.handle)}>Ver ficha y comentarios</button>
            </article>
          );
        })}
      </div>
      <EntityResolutionTable />
      {selected && <InfluencerProfile handle={selected} onClose={() => onOpen(undefined)} />}
    </div>
  );
}
