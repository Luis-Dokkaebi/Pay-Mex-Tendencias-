// Mejora 6 — Pagos, divisas, logística y entregas. Pay Mex NO es banco:
// orquesta, registra y concilia; los fondos los mueven proveedores autorizados.
import { useState } from 'react';
import { DEMO_DOSSIER, DEMO_FX, DEMO_ORDERS, DEMO_PAYMENTS } from '../data/operations';
import { completeStage, createShipment, currentStageIndex, dossierCompleteness, raiseException, resolveException, type Shipment } from '../domain/logistics';
import { convertUsdToMxn, PAYMENT_RAILS, PAYMEX_FINANCIAL_ROLE, reconcile, type FxQuote } from '../domain/payments';
import { DemoBadge, Tag } from './Panel';
import { Field, mxn, mxn2, Notice, nowIso } from './ui';
import { useApi } from './useApi';

interface FxDto { rate: number; date: string; source: string }

const reconTone = { conciliado: 'ok', 'pago parcial': 'warn', sobrepago: 'warn', 'sin pago': 'err' } as const;

export function OperationsView() {
  const fxApi = useApi<FxDto>('/api/fx');
  const live: FxQuote | null = fxApi.status === 'ok' ? { pair: 'USD/MXN', rate: fxApi.data.rate, asOf: `${fxApi.data.date}T18:00:00Z`, source: fxApi.data.source, kind: 'oficial (Banxico FIX)' } : null;
  const fx = live ?? DEMO_FX;
  const [usd, setUsd] = useState(1150);
  const [spread, setSpread] = useState(1);
  const conv = convertUsdToMxn(Number.isFinite(usd) && usd >= 0 ? usd : 0, fx, Math.min(Math.max(spread, 0), 20) / 100, nowIso());
  const recon = reconcile(DEMO_ORDERS, DEMO_PAYMENTS);

  return (
    <div className="view operations">
      <header className="view-head">
        <h2>Pagos, divisas y logística <DemoBadge /></h2>
        <p className="muted small"><b>{PAYMEX_FINANCIAL_ROLE}</b> Stablecoins y Bitcoin son rieles opcionales y desacoplados: el motor no depende de ellos.</p>
      </header>

      <div className="grid2">
        <section className="card">
          <h3>Tipo de cambio USD/MXN</h3>
          {fxApi.status === 'loading' && <p className="tiny muted" role="status">Consultando /api/fx…</p>}
          {fxApi.status === 'error' && <Notice tone="warn" text={`Sin dato oficial: ${fxApi.error}. Se usa el supuesto indicativo DEMO.`} />}
          <p className="big-num">{fx.rate.toFixed(4)} <Tag tone={live ? 'ok' : 'warn'}>{fx.kind}</Tag></p>
          <p className="tiny muted">{fx.source} · {fx.asOf.slice(0, 10)}</p>
          <div className="row wrap gap">
            <Field label="Monto a proveedor (USD)"><input type="number" min={0} value={usd} onChange={(e) => setUsd(Number(e.target.value))} /></Field>
            <Field label="Diferencial cambiario %"><input type="number" min={0} max={20} step={0.1} value={spread} onChange={(e) => setSpread(Number(e.target.value))} /></Field>
          </div>
          <dl className="metrics">
            <dt>Al tipo de cambio</dt><dd>{mxn2(conv.mxnAtRate)}</dd>
            <dt>Diferencial</dt><dd>{mxn2(conv.spreadMxn)}</dd>
            <dt>Total estimado</dt><dd><b>{mxn2(conv.totalMxn)}</b></dd>
            <dt>Antigüedad del dato</dt><dd>{conv.ageHours} h {conv.stale && <Tag tone="warn">desactualizado</Tag>}</dd>
          </dl>
          <p className="tiny muted">FIX es referencia oficial; el tipo de operación real lo fija el proveedor de pagos.</p>
        </section>

        <section className="card">
          <h3>Rieles de pago (modulares)</h3>
          <ul className="rails">
            {PAYMENT_RAILS.map((r) => (
              <li key={r.id}>
                <div className="row gap"><b className="grow">{r.name}</b><Tag tone={r.status === 'PLANEADA' ? 'muted' : 'warn'}>{r.status}</Tag></div>
                <span className="tiny muted">{r.provider} · {r.note}{r.optional ? ' · opcional' : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card">
        <h3>Conciliación de pagos (idempotente)</h3>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Orden</th><th>Referencia</th><th>Importe</th><th>Pagado</th><th>Estado</th><th>Pagos</th></tr></thead>
            <tbody>
              {recon.orders.map((o) => (
                <tr key={o.order.id}><td className="mono">{o.order.id}</td><td className="mono">{o.order.reference}</td><td className="num">{mxn(o.order.amountMxn)}</td><td className="num">{mxn(o.paidMxn)}</td><td><Tag tone={reconTone[o.status]}>{o.status}</Tag></td><td className="tiny mono">{o.paymentIds.join(', ') || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="tiny">Pagos sin orden: {recon.unmatchedPayments.map((x) => `${x.id} (${x.reference}, ${mxn(x.amountMxn)})`).join(', ') || 'ninguno'} · Duplicados ignorados: {recon.duplicatesIgnored.join(', ') || 'ninguno'}</p>
      </section>

      <ShipmentTracker />

      <Dossier />
    </div>
  );
}

function ShipmentTracker() {
  const [ship, setShip] = useState<Shipment>(() => createShipment('ENV-DEMO-001', 'Bolsa tote de algodón estampada × 1000'));
  const [evidence, setEvidence] = useState('');
  const [responsible, setResponsible] = useState('');
  const [exception, setException] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const idx = currentStageIndex(ship);
  const current = ship.stages[idx];

  const complete = () => {
    try {
      setShip(completeStage(ship, { date: nowIso().slice(0, 10), evidence, responsible }));
      setEvidence('');
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
    }
  };

  return (
    <section className="card">
      <h3>Seguimiento de importación · <span className="mono">{ship.id}</span> <DemoBadge /></h3>
      <p className="tiny muted">{ship.productName}. Cada etapa exige fecha, evidencia y responsable. La aprobación la firma una persona (no un agente). Una excepción abierta bloquea el avance.</p>
      <ol className="stages">
        {ship.stages.map((st, i) => (
          <li key={st.stage} className={`stage ${st.status === 'completada' ? 'done' : st.status === 'excepción' ? 'exc' : i === idx ? 'active' : ''}`}>
            <span className="n">{i + 1}</span>
            <div>
              <b>{st.stage}</b> <Tag tone={st.status === 'completada' ? 'ok' : st.status === 'excepción' ? 'err' : st.status === 'en curso' ? 'info' : 'muted'}>{st.status}</Tag>
              {st.date && <span className="tiny muted"> · {st.date} · {st.responsible} · evidencia: {st.evidence}</span>}
              {st.exceptions.length > 0 && <span className="tiny err"> · excepciones: {st.exceptions.join('; ')}</span>}
            </div>
          </li>
        ))}
      </ol>
      {current ? (
        <div className="row wrap gap end">
          <Field label={`Evidencia para “${current.stage}”`}><input value={evidence} maxLength={140} onChange={(e) => setEvidence(e.target.value)} placeholder="Folio, BL, pedimento, foto de entrega…" /></Field>
          <Field label="Responsable"><input value={responsible} maxLength={60} onChange={(e) => setResponsible(e.target.value)} placeholder="Persona o AG-xx" /></Field>
          <button type="button" className="btn ok" onClick={complete}>Completar etapa</button>
          <Field label="Excepción"><input value={exception} maxLength={140} onChange={(e) => setException(e.target.value)} placeholder="Retraso, faltante, revisión aduanal…" /></Field>
          <button type="button" className="btn ghost" disabled={!exception.trim()} onClick={() => { setShip(raiseException(ship, exception)); setException(''); }}>Registrar excepción</button>
          <button type="button" className="btn ghost" disabled={current.status !== 'excepción'} onClick={() => setShip(resolveException(ship))}>Resolver excepción</button>
        </div>
      ) : <Notice tone="ok" text="Entregado: todas las etapas completadas con evidencia." />}
      {err && <Notice tone="err" text={err} onClose={() => setErr(null)} />}
    </section>
  );
}

function Dossier() {
  const d = dossierCompleteness(DEMO_DOSSIER);
  return (
    <section className="card">
      <h3>Expediente documental de importación — {d.received}/{d.required} obligatorios ({Math.round(d.pct * 100)}%)</h3>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Documento</th><th>Requerido</th><th>Responsable</th><th>Estado</th></tr></thead>
          <tbody>{DEMO_DOSSIER.map((x) => <tr key={x.name}><td>{x.name}</td><td className="tiny">{x.required}</td><td className="tiny">{x.owner}</td><td><Tag tone={x.status === 'recibido' ? 'ok' : x.status === 'no aplica' ? 'muted' : 'warn'}>{x.status}</Tag></td></tr>)}</tbody>
        </table>
      </div>
      {d.blocking.length > 0 && <p className="tiny warn">Bloquean el despacho: {d.blocking.join(', ')}.</p>}
      <p className="tiny muted">Pay Mex no sustituye al agente aduanal: clasificación arancelaria, NOM y contribuciones definitivas las determina el agente con patente.</p>
    </section>
  );
}
