import { useState } from 'react';
import { PRODUCTS } from '../data/demo';
import { trendScore } from '../domain/trend';
import { DemoBadge, Tag } from './Panel';

type Platform = 'Shopify' | 'Magento / Adobe Commerce' | 'WordPress / WooCommerce';
type ConnState = 'no conectado' | 'autorizando' | 'conectado (demo)';

const PLATFORMS: { name: Platform; scopes: string[]; api: string }[] = [
  { name: 'Shopify', scopes: ['read_products', 'read_inventory', 'read_orders'], api: 'Admin API (OAuth)' },
  { name: 'Magento / Adobe Commerce', scopes: ['Catalog::products (lectura)', 'Sales::orders (lectura)'], api: 'REST API (OAuth 1.0a / token de integración)' },
  { name: 'WordPress / WooCommerce', scopes: ['read'], api: 'WooCommerce REST API (claves de solo lectura)' },
];

const FLOW = [
  'El comerciante autoriza la conexión',
  'Pay Mex lee catálogo, precios, inventario y ventas permitidas',
  'Analiza categoría y perfil comercial',
  'Detecta productos de tendencia adecuados',
  'Busca proveedores y calcula costo puesto en México',
  'Estima margen con supuestos visibles',
  'Prepara borrador de ficha',
  'El comerciante revisa y aprueba',
  'Solo entonces se publica/importa',
  'Sincroniza pedidos, inventario y tracking según capacidades reales',
];

const STORAGE_KEY = 'paymex.merchant.v1';

function loadConn(): Record<string, ConnState> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ConnState>) : {};
  } catch {
    return {};
  }
}

export function MerchantView() {
  const [conn, setConn] = useState<Record<string, ConnState>>(loadConn);
  const [authFor, setAuthFor] = useState<Platform | null>(null);
  const [step, setStep] = useState(0);
  const [published, setPublished] = useState(false);
  const [approved, setApproved] = useState(false);
  const connected = Object.values(conn).some((c) => c === 'conectado (demo)');
  const save = (next: Record<string, ConnState>) => {
    setConn(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // almacenamiento no disponible: el estado vive solo en memoria
    }
  };
  const authorize = (p: Platform) => {
    save({ ...conn, [p]: 'conectado (demo)' });
    setAuthFor(null);
    setStep(7);
  };
  const recs = PRODUCTS.map((p) => ({ p, s: trendScore(p.signals).score })).sort((a, b) => b.s - a.s).slice(0, 3);

  return (
    <div className="view merchant">
      <header className="view-head">
        <h2>Pay Mex para comerciantes <DemoBadge /></h2>
        <p className="muted small">Conexión mediante APIs oficiales con OAuth y mínimo privilegio. <b>Ninguna tienda real está conectada:</b> la autorización de esta pantalla es una simulación. Nada se publica, compra ni modifica sin aprobación explícita.</p>
      </header>
      <div className="store-grid">
        {PLATFORMS.map((p) => (
          <article key={p.name} className="store-card">
            <h3>{p.name}</h3>
            <p className="tiny muted">{p.api}</p>
            <p className="tiny">Permisos solicitados: {p.scopes.join(', ')}</p>
            <p><Tag tone={conn[p.name] === 'conectado (demo)' ? 'ok' : 'muted'}>{conn[p.name] ?? 'no conectado'}</Tag></p>
            {conn[p.name] === 'conectado (demo)' ? (
              <button type="button" className="btn small ghost" onClick={() => save({ ...conn, [p.name]: 'no conectado' })}>Revocar acceso</button>
            ) : (
              <button type="button" className="btn small" onClick={() => setAuthFor(p.name)}>Conectar (demo)</button>
            )}
          </article>
        ))}
      </div>

      {authFor && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={`Autorizar ${authFor}`}>
          <div className="modal-box">
            <h3>Autorizar a Pay Mex en {authFor}</h3>
            <p className="small">Pay Mex solicita <b>solo lectura</b> de: {PLATFORMS.find((x) => x.name === authFor)!.scopes.join(', ')}.</p>
            <p className="small">La escritura (publicar fichas, modificar inventario) requerirá una aprobación separada en cada acción.</p>
            <p className="tiny warn">Simulación: en producción este paso redirige a la pantalla OAuth oficial de la plataforma. Los secretos se guardan en el backend, nunca en el navegador.</p>
            <div className="row gap">
              <button type="button" className="btn ok" onClick={() => authorize(authFor)}>Autorizar (demo)</button>
              <button type="button" className="btn ghost" onClick={() => setAuthFor(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      <h3>Flujo</h3>
      <ol className="merchant-flow">
        {FLOW.map((f, i) => {
          const done = connected && (i < step || (i === 7 && approved) || (i === 8 && published));
          const active = connected && i === step;
          return <li key={f} className={done ? 'done' : active ? 'active' : ''}><span className="n">{i + 1}</span>{f}</li>;
        })}
      </ol>

      {connected ? (
        <section className="merchant-recs">
          <h3>Recomendaciones para tu tienda <DemoBadge /></h3>
          <div className="row wrap gap">
            {recs.map(({ p, s }) => (
              <article key={p.id} className="rec">
                <b>{p.emoji} {p.name}</b>
                <span className="tiny">Score {s} · categoría {p.category}</span>
                <span className="tiny muted">Borrador de ficha preparado por AG-29</span>
              </article>
            ))}
          </div>
          <div className="row gap wrap">
            <button type="button" className="btn ok" disabled={approved} onClick={() => { setApproved(true); setStep(8); }}>{approved ? 'Borradores aprobados' : 'Revisar y aprobar borradores'}</button>
            <button type="button" className="btn" disabled={!approved || published} onClick={() => { setPublished(true); setStep(9); }}>{published ? 'Publicado (simulado)' : 'Publicar en tienda'}</button>
          </div>
          {!approved && <p className="tiny warn">Publicar está bloqueado hasta que apruebes los borradores.</p>}
          {published && <p className="tiny ok">Publicación SIMULADA: no se envió nada a ninguna tienda real (conector pendiente).</p>}
        </section>
      ) : (
        <p className="muted small">Conecta una tienda (demo) para ver recomendaciones adecuadas a tu catálogo.</p>
      )}
    </div>
  );
}
