// Mejora 1 — Ficha de influencer: publicaciones con producto resuelto, patrocinio,
// métricas separadas, calidad de evidencia, comentarios clasificados y limitaciones.
import { PRODUCTS } from '../data/demo';
import { influencerProfile, RESOLVED_POSTS } from '../data/radar';
import { Tag } from './Panel';
import { pct } from './ui';

const rate = (x: number | null) => (x === null ? 's/d' : pct(x, 2));
const kindTone = (k: string) => (k.includes('intención') || k.includes('pregunta de compra') ? 'ok' : k === 'objeción' || k === 'queja' ? 'err' : 'muted');

export function InfluencerProfile({ handle, onClose }: { handle: string; onClose: () => void }) {
  const prof = influencerProfile(handle);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={`Ficha de ${handle}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box wide">
        <header className="row gap">
          <h3 className="grow mono">{handle}</h3>
          <button type="button" className="close" onClick={onClose} aria-label="Cerrar ficha">✕</button>
        </header>
        {!prof ? <p className="muted">Creador no encontrado en la muestra demo.</p> : (
          <>
            <p className="small">{prof.creator.platform} · {prof.creator.category} · {prof.creator.market} · score {prof.score}/100 · intención alta en {pct(prof.highIntentShare)} de {prof.comments.length} comentarios analizados · consulta {prof.queriedAt} <Tag tone="warn">DEMO</Tag></p>
            <h4>Publicaciones ({prof.posts.length})</h4>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Publicación</th><th>Producto detectado</th><th>Patrocinio</th><th>Likes/vistas</th><th>Coment./vistas</th><th>Compartidos/vistas</th><th>Intención/coment.</th><th>Evidencia</th></tr></thead>
                <tbody>
                  {prof.posts.map(({ post, product, sponsorship, breakdown, evidence }) => (
                    <tr key={post.id}>
                      <td className="tiny"><span className="mono">{post.id}</span><br />{post.date} · “{post.caption.slice(0, 60)}…”<br />{post.url ?? 'sin URL (ficticia)'}</td>
                      <td className="tiny">{product ? `${PRODUCTS.find((p) => p.id === product.productId)?.name} (${product.method}, conf. ${product.confidence})` : <Tag tone="warn">no resuelto</Tag>}</td>
                      <td className="tiny">{sponsorship}</td>
                      <td>{rate(breakdown.likeRate)}</td><td>{rate(breakdown.commentRate)}</td><td>{rate(breakdown.shareRate)}</td><td>{rate(breakdown.intentCommentRate)}</td>
                      <td><Tag tone={evidence === 'alta' ? 'ok' : evidence === 'media' ? 'warn' : 'err'}>{evidence}</Tag></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h4>Comentarios clasificados (intención primero)</h4>
            <ul className="comments">
              {prof.comments.map((c, i) => (
                <li key={`${i}-${c.text}`}>“{c.text}” <Tag tone={kindTone(c.analysis.kind)}>{c.analysis.kind}</Tag> <span className="tiny muted">intención {c.analysis.intent} · {c.analysis.sentiment}{c.analysis.matched.length ? ` · señales: ${c.analysis.matched.join(', ')}` : ''}</span></li>
              ))}
            </ul>
            <h4>Limitaciones</h4>
            <ul className="tiny">{prof.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
          </>
        )}
      </div>
    </div>
  );
}

/** Resolución de entidades sobre todas las publicaciones demo, incluidas las no resueltas. */
export function EntityResolutionTable() {
  return (
    <section className="card">
      <h3>Resolución de producto en publicaciones (AG-11/AG-12)</h3>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Publicación</th><th>Texto</th><th>Producto</th><th>Método</th><th>Confianza</th></tr></thead>
          <tbody>
            {RESOLVED_POSTS.map(({ post, resolution }) => (
              <tr key={post.id}>
                <td className="mono tiny">{post.id}<br />{post.platform}</td>
                <td className="tiny">{post.caption}</td>
                <td className="tiny">{resolution ? PRODUCTS.find((p) => p.id === resolution.productId)?.name : <Tag tone="warn">sin resolver: requiere revisión humana</Tag>}</td>
                <td className="tiny">{resolution?.method ?? '—'}</td>
                <td>{resolution ? resolution.confidence.toFixed(2) : '< 0.45'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
