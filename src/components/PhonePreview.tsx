// «Ver cómo usuario de Pay Mex»: teléfono grande, legible e interactivo con las
// pantallas del usuario final. Usa los mismos módulos de dominio; datos DEMO etiquetados.
import { useEffect, useRef, useState } from 'react';
import { DEMO_AS_OF, PRODUCTS, type Product } from '../data/demo';
import { INTEGRATIONS, STATUS_TONE } from '../data/integrations';
import { creatorsFor, opportunityFor, radarRanking } from '../data/radar';
import { mentionSeries } from '../data/social';
import { validateDelivery } from '../domain/delivery';
import { holtForecast } from '../domain/opportunity';
import { compareSuppliers } from '../domain/suppliers';
import { SHIPMENT_STAGES } from '../domain/logistics';
import { Tag } from './Panel';
import { LineChart, mxn, mxn2, pct } from './ui';

type Screen = 'inicio' | 'radar' | 'producto' | 'pedidos' | 'integraciones';
type ViewState = 'normal' | 'cargando' | 'vacío' | 'error';

const TABS: [Screen, string, string][] = [['inicio', '⌂', 'Inicio'], ['radar', '◎', 'Radar'], ['pedidos', '▤', 'Pedidos'], ['integraciones', 'ⓘ', 'Integraciones']];

export function PhonePreview({ onClose }: { onClose: () => void }) {
  const [screen, setScreen] = useState<Screen>('inicio');
  const [pid, setPid] = useState<string>('p1');
  const [vs, setVs] = useState<ViewState>('normal');
  const [toast, setToast] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | 'cotizacion' | 'compra'>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const p = PRODUCTS.find((x) => x.id === pid) ?? PRODUCTS[0];
  const open = (id: string) => { setPid(id); setScreen('producto'); };

  return (
    <div className="modal phone-modal" role="dialog" aria-modal="true" aria-label="Vista previa como usuario de Pay Mex" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="phone-side">
        <h2>Ver cómo usuario de Pay Mex</h2>
        <p className="small muted">Interactivo: toca tarjetas, botones y la barra inferior. Datos DEMO.</p>
        <fieldset>
          <legend className="tiny">Estado de pantalla</legend>
          {(['normal', 'cargando', 'vacío', 'error'] as ViewState[]).map((s) => (
            <label key={s} className="check"><input type="radio" name="vs" checked={vs === s} onChange={() => setVs(s)} /> {s}</label>
          ))}
        </fieldset>
        <button ref={closeRef} type="button" className="btn ghost" onClick={onClose}>Cerrar vista previa</button>
      </aside>
      <div className="phone" aria-live="polite">
        <div className="phone-notch" aria-hidden />
        <div className="phone-status"><span>9:41</span><span className="demo-pill">DEMO</span><span>5G ▮▮▮</span></div>
        <div className="phone-screen">
          {vs === 'cargando' && <PhoneLoading />}
          {vs === 'error' && <PhoneError onRetry={() => setVs('normal')} />}
          {vs === 'vacío' && <PhoneEmpty screen={screen} />}
          {vs === 'normal' && screen === 'inicio' && <Home onOpen={open} />}
          {vs === 'normal' && screen === 'radar' && <Radar onOpen={open} />}
          {vs === 'normal' && screen === 'producto' && <ProductScreen p={p} onBack={() => setScreen('inicio')} onQuote={() => setConfirm('cotizacion')} onBuy={() => setConfirm('compra')} />}
          {vs === 'normal' && screen === 'pedidos' && <Orders />}
          {vs === 'normal' && screen === 'integraciones' && <Integrations />}
        </div>
        {confirm && (
          <div className="phone-sheet" role="alertdialog" aria-label="Confirmación">
            <h4>{confirm === 'cotizacion' ? 'Solicitar cotización' : 'Comprar / importar'}</h4>
            <p>{confirm === 'cotizacion' ? `Se creará un borrador de RFQ para ${p.name}. Un responsable debe aprobarlo antes de enviarlo.` : `La compra de ${p.orderQty} u requiere aprobación explícita. No se cobrará nada en esta demo.`}</p>
            <div className="row gap">
              <button type="button" className="pbtn" onClick={() => { setToast(confirm === 'cotizacion' ? '✓ Borrador de cotización creado · pendiente de aprobación' : '✓ Solicitud de compra enviada a aprobación · sin cargo'); setConfirm(null); }}>Confirmar</button>
              <button type="button" className="pbtn ghost" onClick={() => setConfirm(null)}>Cancelar</button>
            </div>
          </div>
        )}
        {toast && <button type="button" className="phone-toast" onClick={() => setToast(null)}>{toast}</button>}
        <nav className="phone-tabs" aria-label="Navegación de la app">
          {TABS.map(([k, icon, label]) => (
            <button type="button" key={k} className={screen === k || (k === 'inicio' && screen === 'producto') ? 'on' : ''} onClick={() => setScreen(k)}><span aria-hidden>{icon}</span>{label}</button>
          ))}
        </nav>
      </div>
    </div>
  );
}

function Thumb({ p }: { p: Product }) {
  return <span className="p-thumb" style={{ ['--h' as string]: p.hue }} aria-label={`Ilustración de ${p.name} (no es foto real)`} role="img">{p.emoji}</span>;
}

function Home({ onOpen }: { onOpen: (id: string) => void }) {
  const top = radarRanking().slice(0, 4);
  return (
    <div className="pscreen">
      <h3 className="ptitle">Hola 👋</h3>
      <p className="psub">Oportunidades para México · {DEMO_AS_OF}</p>
      <div className="pcards">
        {top.map(({ p, o }) => (
          <button type="button" key={p.id} className="pcard" onClick={() => onOpen(p.id)}>
            <Thumb p={p} />
            <span className="pcard-body">
              <b>{p.name}</b>
              <span className="pprice">{mxn(p.refPriceMxn[0])}–{mxn(p.refPriceMxn[1])}</span>
              <span className="pmeta">Score <b>{o.score}</b> · {p.category}</span>
            </span>
            <span className="pchev" aria-hidden>›</span>
          </button>
        ))}
      </div>
      <p className="pfoot">Imágenes ilustrativas. Score heurístico, no garantiza ventas.</p>
    </div>
  );
}

function Radar({ onOpen }: { onOpen: (id: string) => void }) {
  const r = radarRanking();
  return (
    <div className="pscreen">
      <h3 className="ptitle">Radar</h3>
      <p className="psub">Opportunity Score · 0–100</p>
      <ol className="plist">
        {r.map(({ p, o }, i) => (
          <li key={p.id}><button type="button" onClick={() => onOpen(p.id)}><span className="prank">{i + 1}</span><Thumb p={p} /><span className="grow">{p.name}</span><b className={`pscore b-${o.band}`}>{o.score}</b></button></li>
        ))}
      </ol>
    </div>
  );
}

function ProductScreen({ p, onBack, onQuote, onBuy }: { p: Product; onBack: () => void; onQuote: () => void; onBuy: () => void }) {
  const o = opportunityFor(p);
  const series = mentionSeries(p.id);
  const fc = holtForecast(series);
  const rows = compareSuppliers(p.suppliers, { qty: p.orderQty, asOf: DEMO_AS_OF }).slice(0, 3);
  const dv = validateDelivery(p.deliveryEvidence, p.deliveryLegs);
  const creators = creatorsFor(p.id);
  return (
    <div className="pscreen">
      <button type="button" className="pback" onClick={onBack}>‹ Volver</button>
      <div className="phero" style={{ ['--h' as string]: p.hue }}><span aria-hidden>{p.emoji}</span><small>Ilustración — no es foto real</small></div>
      <h3 className="ptitle">{p.name}</h3>
      <p className="psub">{p.variant}</p>
      <div className="row gap"><span className="pprice big">{mxn(p.refPriceMxn[0])}–{mxn(p.refPriceMxn[1])}</span><b className={`pscore b-${o.band}`}>{o.score}</b></div>

      <section className="psec">
        <h4>¿Por qué está en tendencia?</h4>
        <ul>{p.thesisFor.slice(0, 3).map((x) => <li key={x.text}>{x.text}</li>)}</ul>
        <LineChart series={series} forecast={fc} height={90} label="Menciones y pronóstico" />
        <p className="pnote">En contra: {p.thesisAgainst[0]}</p>
      </section>
      <section className="psec">
        <h4>Influencers</h4>
        {creators.length ? creators.map((c) => <p key={c.handle} className="prow"><span className="mono">{c.handle}</span><span>{c.platform} · intención {pct(c.intentShare)}</span></p>) : <p className="pnote">Sin creadores en la muestra.</p>}
      </section>
      <section className="psec">
        <h4>Proveedores (costo total)</h4>
        {rows.map((r) => <p key={r.supplier.id} className="prow"><span>{r.landedRank}. {r.supplier.country} · {r.supplier.incoterm}</span><b>{mxn2(r.landedUnitMxn)}/u</b></p>)}
        <p className="pnote">Puesto en México, estimado. {rows[0]?.verification}.</p>
      </section>
      <section className="psec">
        <h4>Entrega</h4>
        <p><Tag tone={dv.under30Claim ? 'ok' : 'warn'}>{dv.label}</Tag></p>
      </section>
      <div className="pactions">
        <button type="button" className="pbtn" onClick={onQuote}>Solicitar cotización</button>
        <button type="button" className="pbtn alt" onClick={onBuy}>Comprar / importar <small>requiere aprobación</small></button>
      </div>
    </div>
  );
}

function Orders() {
  const done = 5;
  return (
    <div className="pscreen">
      <h3 className="ptitle">Mis pedidos</h3>
      <article className="porder">
        <p className="prow"><b>PMX-1001</b><Tag tone="info">en tránsito</Tag></p>
        <p className="psub">Mini licuadora portátil × 600 · DEMO</p>
        <ol className="ptrack">
          {SHIPMENT_STAGES.map((s, i) => <li key={s} className={i < done ? 'done' : i === done ? 'active' : ''}><span />{s}{i === done && <small> · desde 2026-12-02</small>}</li>)}
        </ol>
        <p className="pnote">Fechas y evidencias por etapa en la vista Operaciones.</p>
      </article>
    </div>
  );
}

function Integrations() {
  return (
    <div className="pscreen">
      <h3 className="ptitle">ⓘ Integraciones en desarrollo</h3>
      <p className="psub">Ninguna externa conectada y verificada aún</p>
      <ul className="pint">{INTEGRATIONS.slice(0, 12).map((i) => <li key={i.id}><span>{i.name}</span><Tag tone={STATUS_TONE[i.status]}>{i.status}</Tag></li>)}</ul>
    </div>
  );
}

function PhoneLoading() {
  return <div className="pscreen" role="status" aria-label="Cargando"><div className="skel h" /><div className="skel" /><div className="skel" /><div className="skel" /><p className="psub">Cargando oportunidades…</p></div>;
}

function PhoneError({ onRetry }: { onRetry: () => void }) {
  return <div className="pscreen center" role="alert"><p className="pbig">⚠</p><h3 className="ptitle">No pudimos cargar los datos</h3><p className="psub">Revisa tu conexión. Tus solicitudes no se perdieron.</p><button type="button" className="pbtn" onClick={onRetry}>Reintentar</button></div>;
}

function PhoneEmpty({ screen }: { screen: Screen }) {
  return <div className="pscreen center"><p className="pbig">∅</p><h3 className="ptitle">{screen === 'pedidos' ? 'Aún no tienes pedidos' : 'Sin oportunidades por ahora'}</h3><p className="psub">Te avisaremos cuando el Radar detecte productos para tu categoría.</p></div>;
}
