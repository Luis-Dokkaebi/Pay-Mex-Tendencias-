// Mejora 3 — Supplier Brain: comparación por COSTO TOTAL puesto en México,
// verificación derivada de evidencia y solicitud de cotización con aprobación humana.
import { useState, type FormEvent } from 'react';
import { DEMO_AS_OF, PRODUCTS } from '../data/demo';
import { incotermNote, type Incoterm } from '../domain/landedCost';
import { cheapestPriceIsMisleading, compareSuppliers, createRfq, decideRfq, type Rfq } from '../domain/suppliers';
import { DemoBadge, Tag } from './Panel';
import { Field, mxn, mxn2, Notice, nowIso, pct } from './ui';

const COUNTRIES = ['China', 'Hong Kong', 'Vietnam', 'India', 'Bangladesh'];
const verTone = (v: string) => (v === 'verificado con documentos' ? 'ok' : v === 'verificación parcial' ? 'warn' : 'err');

export function SuppliersView({ productId, onSelect }: { productId?: string; onSelect: (id: string) => void }) {
  const p = PRODUCTS.find((x) => x.id === productId) ?? PRODUCTS[PRODUCTS.length - 1];
  const [qty, setQty] = useState(p.orderQty);
  const [country, setCountry] = useState('todos');
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'err' | 'info' } | null>(null);
  const safeQty = Number.isInteger(qty) && qty > 0 ? Math.min(qty, 100000) : 1;
  const rows = compareSuppliers(p.suppliers, { qty: safeQty, asOf: DEMO_AS_OF }).filter((r) => country === 'todos' || r.supplier.country === country);
  const misleading = cheapestPriceIsMisleading(rows);
  const countries = new Set(p.suppliers.map((s) => s.country));

  return (
    <div className="view suppliers-view">
      <header className="view-head">
        <h2>Supplier Brain — proveedores asiáticos <DemoBadge /></h2>
        <p className="muted small">Ranking por <b>costo total puesto en México</b>, no por precio unitario. “Verificado” solo con documentos verificados (licencia + auditoría o muestra); las declaraciones no cuentan. Proveedores y documentos FICTICIOS.</p>
      </header>

      <div className="row wrap gap controls">
        <Field label="Producto">
          <select value={p.id} onChange={(e) => { onSelect(e.target.value); setQty(PRODUCTS.find((x) => x.id === e.target.value)?.orderQty ?? 500); }}>
            {PRODUCTS.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.name}</option>)}
          </select>
        </Field>
        <Field label="Cantidad a importar"><input type="number" min={1} max={100000} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
        <Field label="País de origen">
          <select value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="todos">Todos</option>
            {COUNTRIES.map((c) => <option key={c} value={c} disabled={!countries.has(c)}>{c}{countries.has(c) ? '' : ' (sin proveedores para este producto)'}</option>)}
          </select>
        </Field>
      </div>

      {misleading && <Notice tone="warn" text="El precio unitario más bajo NO es el menor costo total: flete, Incoterm, MOQ, aranceles y riesgos cambian el ranking." />}
      {rows.length === 0 && <p className="muted">Sin proveedores para el filtro elegido.</p>}

      <div className="supplier-cards">
        {rows.map((r) => {
          const s = p.suppliers.find((x) => x.id === r.supplier.id)!;
          return (
            <article key={s.id} className={`supplier-card${r.landedRank === 1 ? ' best' : ''}`}>
              <header className="row gap">
                <span className="rank">#{r.landedRank}</span>
                <div className="grow">
                  <h3>{s.name}</h3>
                  <p className="tiny muted">{s.city}, {s.country} · {s.foundVia}</p>
                </div>
                <Tag tone={verTone(r.verification)}>{r.verification}</Tag>
              </header>
              <dl className="pc-facts">
                <dt>Costo total puesto</dt><dd><b>{mxn2(r.landedUnitMxn)}/u</b> · {mxn(r.landedTotalMxn)} por {r.orderQty} u <Tag tone="warn">estimado</Tag></dd>
                <dt>Precio unitario</dt><dd>${s.unitPriceUsd.toFixed(2)} USD · ranking por precio #{r.priceRank} <Tag tone="muted">{s.tag}</Tag></dd>
                <dt>Incoterm</dt><dd title={incotermNote(s.incoterm)}>{s.incoterm} — <span className="tiny">{incotermNote(s.incoterm)}</span></dd>
                <dt>MOQ</dt><dd>{s.moq} u {r.belowMoq && <Tag tone="warn">cantidad bajo MOQ: se calcula a {r.orderQty}</Tag>}</dd>
                <dt>Producción</dt><dd>{s.productionDays[0]}–{s.productionDays[1]} días · {s.samples}</dd>
                <dt>Cotización</dt><dd>{s.quoteDate} · vigente a {s.validUntil} {r.quoteExpired && <Tag tone="err">vencida</Tag>}</dd>
                <dt>Pago</dt><dd>{s.paymentTerms}</dd>
                <dt>Riesgo</dt><dd>{pct(r.riskScore)} · confianza {r.confidence}{s.risks.length ? ` · ${s.risks.join('; ')}` : ''}</dd>
              </dl>
              <details>
                <summary className="tiny">Evidencia de verificación ({s.evidence.length})</summary>
                {s.evidence.length ? (
                  <ul className="tiny">{s.evidence.map((e) => <li key={`${e.type}-${e.date}`}>{e.type}: <Tag tone={e.status === 'verificado' ? 'ok' : e.status === 'declarado' ? 'warn' : 'muted'}>{e.status}</Tag> {e.date ?? 'sin fecha'} · {e.source}</li>)}</ul>
                ) : <p className="tiny muted">Sin evidencia registrada.</p>}
              </details>
            </article>
          );
        })}
      </div>

      <RfqPanel productId={p.id} productName={p.name} supplierIds={rows.map((r) => r.supplier.id)} qty={safeQty} defaultIncoterm={rows[0]?.supplier.incoterm ?? 'FOB'}
        rfqs={rfqs.filter((x) => x.productId === p.id)}
        onCreate={(r) => { setRfqs([r, ...rfqs]); setMsg({ tone: 'ok', text: `${r.id} creada como BORRADOR. Requiere aprobación de una persona.` }); }}
        onDecide={(r) => { setRfqs(rfqs.map((x) => (x.id === r.id ? r : x))); setMsg({ tone: 'info', text: `${r.id}: ${r.status}. No se envió nada al proveedor (conector pendiente).` }); }}
        onError={(text) => setMsg({ tone: 'err', text })}
      />
      {msg && <Notice tone={msg.tone} text={msg.text} onClose={() => setMsg(null)} />}
    </div>
  );
}

interface RfqPanelProps {
  productId: string;
  productName: string;
  supplierIds: string[];
  qty: number;
  defaultIncoterm: Incoterm;
  rfqs: Rfq[];
  onCreate: (r: Rfq) => void;
  onDecide: (r: Rfq) => void;
  onError: (m: string) => void;
}

function RfqPanel({ productId, productName, supplierIds, qty, defaultIncoterm, rfqs, onCreate, onDecide, onError }: RfqPanelProps) {
  const [specs, setSpecs] = useState('');
  const [requester, setRequester] = useState('');
  const [approver, setApprover] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [incoterm, setIncoterm] = useState<Incoterm>(defaultIncoterm);
  const selected = chosen.filter((id) => supplierIds.includes(id));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    try {
      onCreate(createRfq({ productId, productName, supplierIds: selected, qty, specs, incoterm, destination: 'CDMX, México', requester }, nowIso()));
      setSpecs('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Error al crear la solicitud');
    }
  };
  const decide = (r: Rfq, approve: boolean) => {
    try {
      onDecide(decideRfq(r, approver, approve, nowIso()));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Error al decidir');
    }
  };

  return (
    <section className="card rfq">
      <h3>Solicitar cotización (RFQ)</h3>
      <form onSubmit={submit} className="rfq-form">
        <fieldset>
          <legend className="tiny muted">Proveedores</legend>
          <div className="row wrap gap">
            {supplierIds.map((id) => (
              <label key={id} className="check"><input type="checkbox" checked={selected.includes(id)} onChange={(e) => setChosen(e.target.checked ? [...selected, id] : selected.filter((x) => x !== id))} /> <span className="mono tiny">{id}</span></label>
            ))}
          </div>
        </fieldset>
        <div className="row wrap gap">
          <Field label="Incoterm solicitado"><select value={incoterm} onChange={(e) => setIncoterm(e.target.value as Incoterm)}>{(['EXW', 'FOB', 'CIF', 'DDP'] as Incoterm[]).map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Cantidad"><input value={qty} readOnly /></Field>
          <Field label="Solicitante"><input value={requester} maxLength={60} onChange={(e) => setRequester(e.target.value)} placeholder="Nombre" /></Field>
        </div>
        <Field label="Especificaciones (10–2000 caracteres)"><textarea value={specs} maxLength={2000} rows={3} onChange={(e) => setSpecs(e.target.value)} placeholder="Material, medidas, empaque, certificaciones requeridas…" /></Field>
        <button type="submit" className="btn">Crear borrador de RFQ</button>
      </form>
      {rfqs.length > 0 && (
        <div className="rfq-list">
          <Field label="Aprobador (persona; los agentes AG-xx no pueden aprobar)"><input value={approver} maxLength={60} onChange={(e) => setApprover(e.target.value)} placeholder="Nombre de quien aprueba" /></Field>
          {rfqs.map((r) => (
            <article key={r.id} className="rfq-item">
              <b className="mono">{r.id}</b> <Tag tone={r.status === 'borrador' ? 'warn' : r.status === 'rechazada' ? 'err' : 'info'}>{r.status}</Tag>
              <p className="tiny">{r.qty} u · {r.incoterm} · {r.supplierIds.join(', ')} · {r.specs}</p>
              {r.status === 'borrador' && (
                <div className="row gap">
                  <button type="button" className="btn small ok" onClick={() => decide(r, true)}>Aprobar</button>
                  <button type="button" className="btn small ghost" onClick={() => decide(r, false)}>Rechazar</button>
                </div>
              )}
              <ul className="tiny muted">{r.log.map((l) => <li key={l}>{l}</li>)}</ul>
            </article>
          ))}
        </div>
      )}
      <p className="tiny muted">Aun aprobada, la RFQ NO se envía: no existe conector de proveedor (integración “Envío de solicitudes de cotización”: PLANEADA).</p>
    </section>
  );
}
