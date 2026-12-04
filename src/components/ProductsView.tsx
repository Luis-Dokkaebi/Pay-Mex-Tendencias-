import { useState } from 'react';
import { DEMO_AS_OF, DEMO_LABEL, PRODUCTS, type Product, type Supplier } from '../data/demo';
import { validateDelivery, EVIDENCE_LABELS, TIMELINE_STEPS, type DeliveryEvidence } from '../domain/delivery';
import { computeLandedCost, DEFAULT_ASSUMPTIONS, incotermNote, type LandedCostResult } from '../domain/landedCost';
import { forecast, trendScore } from '../domain/trend';
import { DemoBadge, Tag } from './Panel';

const mxn = (x: number) => x.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
type DetailTab = 'tesis' | 'proveedores' | 'costo';

function landedFor(p: Product, s: Supplier, qty = p.orderQty, overrides: Partial<typeof DEFAULT_ASSUMPTIONS> = {}): LandedCostResult {
  return computeLandedCost({ ...DEFAULT_ASSUMPTIONS, ...overrides, unitPriceUsd: s.unitPriceUsd, qty: Math.max(qty, 1), incoterm: s.incoterm });
}

/** Margen sobre precio neto de IVA, excluyendo IVA de importación (acreditable). */
export function marginFor(p: Product, lc: LandedCostResult, qty: number): number {
  const price = (p.refPriceMxn[0] + p.refPriceMxn[1]) / 2 / 1.16;
  const iva = lc.lines.find((l) => l.key === 'iva')?.mxn ?? 0;
  const unitCost = (lc.totalMxn - iva) / qty;
  return (price - unitCost) / price;
}

function bestSupplier(p: Product): { s: Supplier; lc: LandedCostResult } {
  return p.suppliers.map((s) => ({ s, lc: landedFor(p, s) })).sort((a, b) => a.lc.perUnitMxn - b.lc.perUnitMxn)[0];
}

function ProductImage({ p, big = false }: { p: Product; big?: boolean }) {
  return (
    <figure className={`p-img${big ? ' big' : ''}`} style={{ ['--h' as string]: p.hue }}>
      <span aria-hidden>{p.emoji}</span>
      <figcaption>Ilustración — no es foto real</figcaption>
    </figure>
  );
}

function Forecast({ p }: { p: Product }) {
  const f = forecast(trendScore(p.signals).score, p.seasonalFactor);
  return (
    <div className="forecast">
      {f.map((x) => (
        <div key={x.horizon} className="fc">
          <span className="tiny muted">{x.horizon} d</span>
          <b className={x.mid >= 100 ? 'up' : 'down'}>{x.mid}</b>
          <span className="tiny muted">[{x.low}–{x.high}]</span>
        </div>
      ))}
    </div>
  );
}

interface ProductsViewProps {
  selectedId?: string;
  onSelect: (id?: string) => void;
  onOpenMerchant: () => void;
}

export function ProductsView({ selectedId, onSelect, onOpenMerchant }: ProductsViewProps) {
  const [tab, setTab] = useState<DetailTab>('tesis');
  const [notice, setNotice] = useState<string | null>(null);
  const selected = PRODUCTS.find((p) => p.id === selectedId);
  const open = (id: string, t: DetailTab) => {
    setTab(t);
    onSelect(id);
  };
  return (
    <div className="view products-view">
      <header className="view-head">
        <h2>Productos en tendencia <DemoBadge text={DEMO_LABEL} /></h2>
        <p className="muted small">Detección semanal, señales actualizadas diariamente (última actualización demo: {DEMO_AS_OF}). Trend Score heurístico 0–100: no es probabilidad calibrada; una tendencia no garantiza ventas.</p>
      </header>
      {notice && <div className="notice" role="status">{notice} <button type="button" className="linkish" onClick={() => setNotice(null)}>cerrar</button></div>}
      <div className={`products-layout${selected ? ' with-detail' : ''}`}>
        <div className="product-grid">
          {PRODUCTS.map((p) => {
            const ts = trendScore(p.signals);
            const best = bestSupplier(p);
            const margin = marginFor(p, best.lc, p.orderQty);
            const dv = validateDelivery(p.deliveryEvidence, p.deliveryLegs);
            return (
              <article key={p.id} className={`product-card${p.id === selectedId ? ' active' : ''}`}>
                <div className="row gap">
                  <ProductImage p={p} />
                  <div className="grow">
                    <h3>{p.name}</h3>
                    <p className="tiny muted">{p.variant} · {p.category}</p>
                    <p className="tiny">{p.market}</p>
                  </div>
                  <div className="score-ring" style={{ ['--s' as string]: ts.score }}><b>{ts.score}</b><span>score</span></div>
                </div>
                <div className="row gap wrap tiny">
                  <span className={p.dailyChangePct >= 0 ? 'up' : 'down'}>Día {p.dailyChangePct >= 0 ? '+' : ''}{p.dailyChangePct}%</span>
                  <span className={p.weeklyChangePct >= 0 ? 'up' : 'down'}>Semana {p.weeklyChangePct >= 0 ? '+' : ''}{p.weeklyChangePct}%</span>
                  <span>Saturación {(p.signals.saturation * 100).toFixed(0)}%</span>
                  <span>Ref. MX {mxn(p.refPriceMxn[0])}–{mxn(p.refPriceMxn[1])}</span>
                </div>
                <Forecast p={p} />
                <dl className="pc-facts">
                  <dt>Proveedores</dt><dd>{p.suppliers.length} localizados · mejor {best.s.country} ${best.s.unitPriceUsd} USD ({best.s.quoteDate}) · MOQ {best.s.moq}</dd>
                  <dt>Costo puesto MX</dt><dd>{mxn(best.lc.perUnitMxn)}/u <Tag tone="warn">estimado</Tag></dd>
                  <dt>Margen est.</dt><dd className={margin >= 0.2 ? 'up' : 'down'}>{(margin * 100).toFixed(0)}% <span className="tiny muted">(precio medio sin IVA)</span></dd>
                  <dt>Entrega</dt><dd>{dv.under30Claim ? <Tag tone="ok">{dv.label}</Tag> : <Tag tone="warn">{dv.label}</Tag>}</dd>
                </dl>
                <div className="row wrap gap actions">
                  <button type="button" className="btn small" onClick={() => open(p.id, 'tesis')}>Ver tesis</button>
                  <button type="button" className="btn small ghost" onClick={() => open(p.id, 'proveedores')}>Comparar proveedores</button>
                  <button type="button" className="btn small ghost" onClick={() => setNotice(`Solicitud de cotización para "${p.name}" registrada en modo demo. Requiere conector de proveedor (pendiente) — no se envió nada.`)}>Solicitar cotización</button>
                  <button type="button" className="btn small ghost" onClick={() => open(p.id, 'costo')}>Preparar compra</button>
                  <button type="button" className="btn small ghost" onClick={onOpenMerchant}>Conectar a mi tienda</button>
                </div>
              </article>
            );
          })}
        </div>
        {selected && <ProductDetail p={selected} tab={tab} setTab={setTab} onClose={() => onSelect(undefined)} onNotice={setNotice} />}
      </div>
    </div>
  );
}

interface DetailProps {
  p: Product;
  tab: DetailTab;
  setTab: (t: DetailTab) => void;
  onClose: () => void;
  onNotice: (n: string) => void;
}

function ProductDetail({ p, tab, setTab, onClose, onNotice }: DetailProps) {
  return (
    <section className="product-detail" aria-label={`Detalle de ${p.name}`}>
      <header className="row gap">
        <ProductImage p={p} big />
        <div className="grow">
          <h2>{p.name}</h2>
          <p className="muted small">{p.variant} · {p.category} · {p.market}</p>
        </div>
        <button type="button" className="close" onClick={onClose} aria-label="Cerrar detalle">✕</button>
      </header>
      <nav className="tabs" aria-label="Secciones del producto">
        {(['tesis', 'proveedores', 'costo'] as DetailTab[]).map((t) => (
          <button type="button" key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t === 'tesis' ? 'Hipótesis y tesis' : t === 'proveedores' ? 'Proveedores asiáticos' : 'Costo puesto y entrega'}
          </button>
        ))}
      </nav>
      {tab === 'tesis' && <Thesis p={p} />}
      {tab === 'proveedores' && <Suppliers p={p} />}
      {tab === 'costo' && <CostAndDelivery p={p} onNotice={onNotice} />}
    </section>
  );
}

function Thesis({ p }: { p: Product }) {
  const ts = trendScore(p.signals);
  return (
    <div className="thesis">
      <h3>¿Por qué Pay Mex cree que puede venderse?</h3>
      <blockquote className="hypothesis">
        <b>HIPÓTESIS:</b> Este producto podría aumentar su demanda en México durante los próximos 30 días porque {p.thesisFor.filter((x) => x.kind === 'observación').map((x) => x.text.toLowerCase()).join('; ')} <Tag tone="muted">señales demo</Tag>
      </blockquote>
      <div className="grid2">
        <div>
          <h4 className="ok">Tesis a favor</h4>
          <ul>
            {p.thesisFor.map((x) => (
              <li key={x.text}>{x.text} <span className="tiny muted">· {x.date} · {x.source}</span> <Tag tone={x.kind === 'observación' ? 'info' : x.kind === 'estimación' ? 'warn' : 'violet'}>{x.kind}</Tag></li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="err">Tesis en contra</h4>
          <ul>{p.thesisAgainst.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="tiny muted">Competidores/alternativas: {p.competitors.join(', ')}</p>
        </div>
      </div>
      <h4>Validación</h4>
      <table className="tbl">
        <thead><tr><th>Indicador</th><th>Periodo</th><th>Umbral</th><th>Resultado real</th></tr></thead>
        <tbody>{p.validation.map((v) => <tr key={v.indicator}><td>{v.indicator}</td><td>{v.period}</td><td>{v.threshold}</td><td>{v.actual}</td></tr>)}</tbody>
      </table>
      <h4>Invalidación</h4>
      <ul>{p.invalidation.map((x) => <li key={x}>{x}</li>)}</ul>
      <h4>Explicación del score ({ts.score}/100)</h4>
      <table className="tbl contrib">
        <thead><tr><th>Señal</th><th>Normalizada</th><th>Peso</th><th>Aporte</th></tr></thead>
        <tbody>
          {ts.contributions.map((c) => (
            <tr key={c.key}>
              <td>{c.label}</td>
              <td><div className="bar"><i style={{ width: `${c.normalized * 100}%`, background: c.weight < 0 ? '#ff4d5e' : '#22d3ee' }} /></div></td>
              <td>{c.weight}</td>
              <td className={c.points < 0 ? 'down' : 'up'}>{c.points > 0 ? '+' : ''}{c.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="tiny muted">{ts.disclaimer} Razones: {p.reasons.join(' · ')}.</p>
    </div>
  );
}

function Suppliers({ p }: { p: Product }) {
  return (
    <div className="suppliers">
      <p className="small muted">Comparación por producto específico; no se asume que un país sea siempre el más barato. Proveedores FICTICIOS (demo). Costo puesto calculado con supuestos por defecto y cantidad {p.orderQty} u.</p>
      <div className="tbl-wrap">
        <table className="tbl comp">
          <thead>
            <tr><th>Proveedor</th><th>Verificación</th><th>Precio unitario</th><th>MOQ / escalas</th><th>Incoterm</th><th>Muestras / producción</th><th>Cert./docs</th><th>Pago</th><th>Riesgos</th><th>Puesto MX/u</th></tr>
          </thead>
          <tbody>
            {p.suppliers.map((s) => {
              const lc = landedFor(p, s);
              return (
                <tr key={s.id}>
                  <td><b>{s.name}</b><br /><span className="tiny muted">{s.city}, {s.country} · {s.foundVia}</span></td>
                  <td><Tag tone={s.verification === 'verificado con documentos' ? 'ok' : s.verification === 'verificación parcial' ? 'warn' : 'err'}>{s.verification}</Tag></td>
                  <td>${s.unitPriceUsd.toFixed(2)} USD<br /><span className="tiny muted">cotiz. {s.quoteDate} · vigente a {s.validUntil}</span> <Tag tone="muted">{s.tag}</Tag></td>
                  <td>{s.tiers.map((t) => <div key={t.qty} className="tiny">≥{t.qty}: ${t.priceUsd}</div>)}</td>
                  <td title={incotermNote(s.incoterm)}>{s.incoterm}</td>
                  <td className="tiny">{s.samples}<br />{s.productionDays[0]}–{s.productionDays[1]} días</td>
                  <td className="tiny">{s.certifications.length ? s.certifications.join(', ') : '—'}</td>
                  <td className="tiny">{s.paymentTerms}</td>
                  <td className="tiny">{s.risks.length ? s.risks.join('; ') : '—'}</td>
                  <td><b>{mxn(lc.perUnitMxn)}</b><br /><Tag tone="warn">estimado</Tag></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CostAndDelivery({ p, onNotice }: { p: Product; onNotice: (n: string) => void }) {
  const [supplierId, setSupplierId] = useState(bestSupplier(p).s.id);
  const [qty, setQty] = useState(p.orderQty);
  const [fx, setFx] = useState(DEFAULT_ASSUMPTIONS.fxMxnPerUsd);
  const [tariff, setTariff] = useState(DEFAULT_ASSUMPTIONS.tariffRate);
  const s = p.suppliers.find((x) => x.id === supplierId) ?? p.suppliers[0];
  const safeQty = Number.isFinite(qty) && qty > 0 ? Math.min(qty, 100000) : 1;
  const lc = landedFor(p, s, safeQty, { fxMxnPerUsd: fx > 0 ? fx : 1, tariffRate: Math.min(Math.max(tariff, 0), 1) });
  const margin = marginFor(p, lc, safeQty);
  const dv = validateDelivery(p.deliveryEvidence, p.deliveryLegs);
  const max = Math.max(...lc.lines.map((l) => l.mxn), 1);
  return (
    <div className="cost">
      <div className="row wrap gap controls">
        <label>Proveedor <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>{p.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.incoterm})</option>)}</select></label>
        <label>Cantidad <input type="number" min={1} max={100000} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></label>
        <label>MXN/USD <input type="number" step="0.1" min={1} value={fx} onChange={(e) => setFx(Number(e.target.value))} /></label>
        <label>Arancel % <input type="number" step="1" min={0} max={100} value={Math.round(tariff * 100)} onChange={(e) => setTariff(Number(e.target.value) / 100)} /></label>
      </div>
      <table className="tbl cost-tbl">
        <thead><tr><th>Componente</th><th>MXN</th><th /><th>Tipo de dato</th></tr></thead>
        <tbody>
          {lc.lines.map((l) => (
            <tr key={l.key}>
              <td>{l.label}</td>
              <td className="num">{mxn(l.mxn)}</td>
              <td className="barcell"><div className="bar"><i style={{ width: `${(l.mxn / max) * 100}%` }} /></div></td>
              <td><Tag tone={l.tag === 'incluido en Incoterm' ? 'muted' : l.tag === 'confirmado' ? 'ok' : 'warn'}>{l.tag}</Tag></td>
            </tr>
          ))}
          <tr className="total"><td>Total puesto en México</td><td className="num">{mxn(lc.totalMxn)}</td><td /><td>{mxn(lc.perUnitMxn)} / unidad</td></tr>
        </tbody>
      </table>
      <p className="small">Margen estimado: <b className={margin >= 0.2 ? 'up' : 'down'}>{(margin * 100).toFixed(1)}%</b> sobre precio medio de referencia sin IVA ({mxn((p.refPriceMxn[0] + p.refPriceMxn[1]) / 2)}).</p>
      <details className="assumptions"><summary>Supuestos</summary><ul>{lc.assumptions.map((a) => <li key={a} className="small">{a}</li>)}</ul></details>

      <h3>Entrega a domicilio</h3>
      <p>{dv.under30Claim ? <Tag tone="ok">{dv.label}</Tag> : <Tag tone="warn">{dv.label}</Tag>}</p>
      <ul className="evidence-check">
        {(Object.keys(EVIDENCE_LABELS) as (keyof DeliveryEvidence)[]).map((k) => (
          <li key={k} className={p.deliveryEvidence[k] ? 'ok' : 'err'}>{p.deliveryEvidence[k] ? '✓' : '✗'} {EVIDENCE_LABELS[k]}</li>
        ))}
      </ul>
      {!dv.under30Claim && <p className="tiny muted">AG-27 bloquea la promesa “menor a 30 días”: falta evidencia ({dv.missing.join(', ') || 'plazo máximo ≥ 30 días'}).</p>}
      <ol className="timeline">
        {TIMELINE_STEPS.map((st, i) => <li key={st} className={i < 1 ? 'done' : i === 1 ? 'active' : ''}><span>{st}</span></li>)}
      </ol>
      <p className="tiny muted">Tramos: {p.deliveryLegs.map((l) => `${l.name} ${l.minDays}–${l.maxDays} d`).join(' · ')}</p>
      <button type="button" className="btn" onClick={() => onNotice(`Compra de ${safeQty} u de "${p.name}" preparada como BORRADOR. Requiere aprobación humana explícita; no se realizó ningún pago ni pedido.`)}>Preparar compra (requiere aprobación)</button>
    </div>
  );
}
