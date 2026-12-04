// Mejora 5 — Pay Mex para Comerciantes: conectores Shopify, WooCommerce y Magento.
// Estado REAL de configuración desde /api/integrations-status; pruebas reales de solo
// lectura vía /api/connector-test; OAuth real de Shopify vía /api/shopify-install.
// La simulación DEMO está separada y etiquetada. Nada se publica sin aprobación.
import { useState } from 'react';
import { clientKey, currentClient } from '../data/client';
import { radarRanking } from '../data/radar';
import { INTEGRATIONS } from '../data/integrations';
import { DemoBadge, Tag } from './Panel';
import { fetchEnvelope, useApi, type ConnectorStatusDto } from './useApi';
import { Field, mxn, Notice, nowIso } from './ui';

type PlatformId = 'shopify' | 'woocommerce' | 'magento';

const PLATFORMS: { id: PlatformId; name: string; api: string; scopes: string[]; write: string }[] = [
  { id: 'shopify', name: 'Shopify', api: 'Admin API · OAuth 2.0', scopes: ['read_products', 'read_inventory', 'read_orders'], write: 'write_products solo tras aprobación por acción (no solicitado aún)' },
  { id: 'woocommerce', name: 'WordPress / WooCommerce', api: 'WooCommerce REST API v3 · claves de consumidor', scopes: ['Productos (lectura)', 'Pedidos (lectura)'], write: 'Claves de escritura separadas, no solicitadas' },
  { id: 'magento', name: 'Magento / Adobe Commerce', api: 'REST API · token de integración', scopes: ['Magento_Catalog::products (lectura)', 'Magento_Sales::sales (lectura)'], write: 'Recursos de escritura no solicitados' },
];

const FLOW = ['El comerciante autoriza (OAuth / claves de solo lectura)', 'Pay Mex lee catálogo, inventario y ventas permitidas', 'Analiza categoría y perfil comercial', 'Cruza con el Radar de oportunidades', 'Busca proveedores y calcula costo puesto', 'Estima margen con supuestos visibles', 'Prepara borrador de ficha', 'El comerciante revisa y aprueba', 'Solo entonces se publica o se compra', 'Sincroniza pedidos, inventario y tracking'];

interface TestResult { ok: boolean; httpStatus: number; detail: string; testedAt: string }
type Tests = Partial<Record<PlatformId, { result: TestResult | null; error: string | null; loading: boolean }>>;

const DEMO_KEY = clientKey('paymex.merchant.v2');

function loadDemo(): { connected: boolean; approved: string[]; published: string[] } {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(DEMO_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object' && 'connected' in parsed) return parsed as { connected: boolean; approved: string[]; published: string[] };
  } catch {
    // almacenamiento no disponible o corrupto: se reinicia la simulación
  }
  return { connected: false, approved: [], published: [] };
}

export function MerchantView() {
  const status = useApi<ConnectorStatusDto>('/api/integrations-status');
  const [tests, setTests] = useState<Tests>({});
  const [shop, setShop] = useState('');
  const configured = (id: PlatformId) => (status.status === 'ok' ? status.data.connectors.find((c) => c.id === id) : undefined);

  const runTest = async (id: PlatformId) => {
    setTests((t) => ({ ...t, [id]: { result: null, error: null, loading: true } }));
    const r = await fetchEnvelope<TestResult>(`/api/connector-test?id=${id}`);
    setTests((t) => ({ ...t, [id]: r.status === 'ok' ? { result: r.data, error: null, loading: false } : { result: null, error: r.status === 'error' ? r.error : 'Sin respuesta', loading: false } }));
  };

  return (
    <div className="view merchant">
      <header className="view-head">
        <h2>Pay Mex para Comerciantes</h2>
        <p className="muted small">Cliente: <b className="mono">{currentClient()}</b> (aislamiento por cliente con <span className="mono">?cliente=</span>). Conexión mediante APIs oficiales y mínimo privilegio. Los secretos viven solo en el servidor. <b>Nada se publica, compra ni modifica sin tu aprobación.</b></p>
      </header>

      {status.status === 'loading' && <p className="tiny muted" role="status">Consultando estado de conectores…</p>}
      {status.status === 'error' && <Notice tone="warn" text={`No se pudo leer el estado real de conectores: ${status.error}`} />}

      <div className="store-grid">
        {PLATFORMS.map((p) => {
          const c = configured(p.id);
          const t = tests[p.id];
          const verified = t?.result?.ok === true;
          const statusLabel = verified ? 'CONECTADA Y VERIFICADA (prueba de lectura superada)' : c?.configured ? 'Configurada en servidor — sin verificar' : 'REQUIERE AUTORIZACIÓN';
          return (
            <article key={p.id} className="store-card">
              <h3>{p.name}</h3>
              <p className="tiny muted">{p.api}</p>
              <p><Tag tone={verified ? 'ok' : c?.configured ? 'info' : 'warn'}>{statusLabel}</Tag></p>
              <dl className="pc-facts tiny">
                <dt>Permisos</dt><dd>{p.scopes.join(', ')}</dd>
                <dt>Escritura</dt><dd>{p.write}</dd>
                <dt>Variables</dt><dd className="mono">{(c?.requiredEnv ?? INTEGRATIONS.find((i) => i.id === p.id)?.envVars ?? []).join(', ')}</dd>
                <dt>Última sincronización</dt><dd>{t?.result ? `${t.result.testedAt.slice(0, 16).replace('T', ' ')} (prueba)` : 'nunca'}</dd>
                <dt>Errores</dt><dd className={t?.error || (t?.result && !t.result.ok) ? 'err' : ''}>{t?.error ?? (t?.result && !t.result.ok ? `HTTP ${t.result.httpStatus}: ${t.result.detail}` : 'ninguno registrado')}</dd>
              </dl>
              {p.id === 'shopify' ? (
                <div className="col gap">
                  <Field label="Tienda (*.myshopify.com)"><input value={shop} maxLength={80} onChange={(e) => setShop(e.target.value)} placeholder="mi-tienda.myshopify.com" /></Field>
                  <a className={`btn small${c?.configured && /\.myshopify\.com$/.test(shop) ? '' : ' disabled'}`} aria-disabled={!c?.configured} href={c?.configured ? `/api/shopify-install?shop=${encodeURIComponent(shop.trim())}` : undefined}>Conectar con Shopify (OAuth real)</a>
                  {!c?.configured && <span className="tiny warn">Deshabilitado: faltan credenciales de la app de Shopify en el servidor.</span>}
                </div>
              ) : (
                <div className="col gap">
                  <button type="button" className="btn small" disabled={!c?.configured || t?.loading} onClick={() => runTest(p.id)}>{t?.loading ? 'Probando…' : 'Probar conexión real (solo lectura)'}</button>
                  {!c?.configured && <span className="tiny warn">Deshabilitado: el comerciante aún no registró claves de solo lectura.</span>}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <h3>Flujo</h3>
      <ol className="merchant-flow">{FLOW.map((f, i) => <li key={f}><span className="n">{i + 1}</span>{f}</li>)}</ol>

      <DemoSandbox />
    </div>
  );
}

function DemoSandbox() {
  const [demo, setDemo] = useState(loadDemo);
  const save = (next: typeof demo) => {
    setDemo(next);
    try {
      window.localStorage.setItem(DEMO_KEY, JSON.stringify(next));
    } catch {
      // sin almacenamiento: la simulación vive solo en memoria
    }
  };
  const drafts = radarRanking().slice(0, 3);
  return (
    <section className="card sandbox">
      <h3>Simulación de tienda <DemoBadge text="DEMO — TIENDA FICTICIA" /></h3>
      <p className="tiny muted">Recorrido completo sin tienda real: conectar → recomendaciones → borradores → aprobación → publicación simulada. No envía nada a ninguna plataforma.</p>
      {!demo.connected ? (
        <button type="button" className="btn" onClick={() => save({ ...demo, connected: true })}>Conectar tienda ficticia (demo)</button>
      ) : (
        <>
          <div className="row gap"><Tag tone="ok">tienda ficticia conectada (demo)</Tag><button type="button" className="btn small ghost" onClick={() => save({ connected: false, approved: [], published: [] })}>Revocar</button></div>
          <div className="draft-grid">
            {drafts.map(({ p, o }) => {
              const approved = demo.approved.includes(p.id);
              const published = demo.published.includes(p.id);
              return (
                <article key={p.id} className="rec">
                  <b>{p.emoji} {p.name}</b>
                  <span className="tiny">Opportunity {o.score}/100 · precio sugerido {mxn(p.refPriceMxn[1])} · categoría {p.category}</span>
                  <span className="tiny muted">Borrador de ficha preparado por AG-29</span>
                  <div className="row gap wrap">
                    <button type="button" className="btn small ok" disabled={approved} onClick={() => save({ ...demo, approved: [...demo.approved, p.id] })}>{approved ? 'Aprobado' : 'Aprobar borrador'}</button>
                    <button type="button" className="btn small" disabled={!approved || published} onClick={() => save({ ...demo, published: [...demo.published, p.id] })}>{published ? 'Publicado (simulado)' : 'Publicar'}</button>
                  </div>
                  {!approved && <span className="tiny warn">Publicar bloqueado hasta aprobar.</span>}
                  {published && <span className="tiny ok">Simulado {nowIso().slice(0, 10)}: no se envió a ninguna tienda real.</span>}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
