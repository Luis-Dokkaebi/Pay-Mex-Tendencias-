// Entregable 9 — Recorrido de un producto de extremo a extremo:
// señal → influencer → hipótesis → proveedor → costo puesto → recomendación al comerciante.
// Cada paso se calcula en vivo con las mismas funciones de dominio que usan las demás vistas.
import { useState } from 'react';
import { DEMO_AS_OF, PRODUCTS } from '../data/demo';
import { creatorsFor, opportunityFor, postsFor } from '../data/radar';
import { mentionSeries } from '../data/social';
import { computeLandedCost, DEFAULT_ASSUMPTIONS } from '../domain/landedCost';
import { betaUpdate, holtForecast } from '../domain/opportunity';
import { unitEconomics } from '../domain/profitability';
import { classifyComment, detectAnomalies, mentionGrowth, summarizeComments } from '../domain/social';
import { cheapestPriceIsMisleading, compareSuppliers } from '../domain/suppliers';
import { validateDelivery } from '../domain/delivery';
import { DemoBadge, Tag } from './Panel';
import { Field, LineChart, mxn, mxn2, pct } from './ui';

export function JourneyView() {
  const [pid, setPid] = useState('p1');
  const p = PRODUCTS.find((x) => x.id === pid) ?? PRODUCTS[0];
  const series = mentionSeries(p.id);
  const growth = mentionGrowth(series);
  const anomalies = detectAnomalies(series);
  const fc = holtForecast(series);
  const posts = postsFor(p.id);
  const creators = creatorsFor(p.id);
  const comments = posts.flatMap((x) => x.comments);
  const summary = summarizeComments(comments);
  const high = comments.filter((c) => classifyComment(c).intent === 'alta');
  const bayes = comments.length ? betaUpdate(2, 8, high.length, comments.length, 0.15) : null;
  const opp = opportunityFor(p);
  const rows = compareSuppliers(p.suppliers, { qty: p.orderQty, asOf: DEMO_AS_OF });
  const win = rows[0];
  const winner = p.suppliers.find((s) => s.id === win.supplier.id)!;
  const landedInput = { ...DEFAULT_ASSUMPTIONS, unitPriceUsd: winner.unitPriceUsd, qty: win.orderQty, incoterm: winner.incoterm };
  const lc = computeLandedCost(landedInput);
  const price = Math.round((p.refPriceMxn[0] + p.refPriceMxn[1]) / 2);
  const ue = unitEconomics({ landed: landedInput, priceInclIvaMxn: price, expectedDemandUnits: Math.round(p.orderQty * 0.85), marketplaceFeeRate: 0.15, paymentGatewayRate: 0.035, adsPerUnitMxn: 25, fixedCostsMxn: 15000, saleIvaRate: 0.16 });
  const dv = validateDelivery(p.deliveryEvidence, p.deliveryLegs);
  const recommend = opp.score >= 50 && ue.contributionMxn > 0 && win.verification !== 'no verificado';

  return (
    <div className="view journey">
      <header className="view-head">
        <h2>Recorrido de un producto: de la señal a la recomendación <DemoBadge /></h2>
        <p className="muted small">Cada paso usa los mismos módulos de dominio que el resto de la app. Señales, creadores y proveedores son FICTICIOS; los cálculos son reales sobre esos datos.</p>
        <Field label="Producto"><select value={p.id} onChange={(e) => setPid(e.target.value)}>{PRODUCTS.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.name}</option>)}</select></Field>
      </header>

      <ol className="journey-steps">
        <li>
          <h3><span className="n">1</span> Señal social <span className="tiny muted">AG-01…AG-07</span></h3>
          <p className="small">Menciones últimos 7 días: <b>{growth.last7}</b> vs {growth.prev7} ({growth.weeklyChangePct === null ? 's/d' : `${growth.weeklyChangePct > 0 ? '+' : ''}${growth.weeklyChangePct}%`}). Pronóstico +30 d: {fc[2].mid} [{fc[2].low}–{fc[2].high}]/día. {anomalies.length ? <Tag tone="warn">{anomalies.length} pico atípico: no cuenta como persistencia</Tag> : <Tag tone="ok">sin picos atípicos</Tag>}</p>
          <LineChart series={series} forecast={fc} marks={anomalies.map((a) => a.index)} height={110} label="Menciones diarias y pronóstico" />
        </li>
        <li>
          <h3><span className="n">2</span> Influencers y comentarios <span className="tiny muted">AG-08…AG-14</span></h3>
          {creators.length ? (
            <p className="small">{creators.map((c) => `${c.handle} (${c.platform}, ${c.sponsored})`).join(' · ')}. {posts.length} publicaciones resueltas a este producto, {summary.total} comentarios: intención alta {pct(summary.highIntentShare)}, objeciones {summary.objections}.</p>
          ) : <p className="small muted">Sin creadores en la muestra demo para este producto: el score usa la señal agregada.</p>}
          {high.slice(0, 2).map((c) => <blockquote key={c} className="quote">“{c}” <Tag tone="ok">intención de compra</Tag></blockquote>)}
        </li>
        <li>
          <h3><span className="n">3</span> Hipótesis <span className="tiny muted">AG-15…AG-19</span></h3>
          <blockquote className="hypothesis"><b>HIPÓTESIS:</b> {p.name} podría aumentar su demanda en México en 30 días. Opportunity Score <b>{opp.score}/100</b> (base {opp.base}, penalizaciones {opp.penaltyTotal}).</blockquote>
          <p className="small">{bayes ? <>P(intención alta &gt; 15%) = <b>{pct(bayes.probAbove)}</b> con {high.length}/{comments.length} comentarios (media {pct(bayes.mean, 1)}).</> : 'Sin comentarios para actualizar la hipótesis.'} Invalidación: {p.invalidation.join('; ')}.</p>
        </li>
        <li>
          <h3><span className="n">4</span> Proveedor <span className="tiny muted">AG-20…AG-24</span></h3>
          <table className="tbl">
            <thead><tr><th>#</th><th>Proveedor</th><th>País</th><th>USD/u</th><th>Incoterm</th><th>Puesto MX/u</th><th>Verificación</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.supplier.id} className={r.landedRank === 1 ? 'hl' : ''}><td>{r.landedRank}</td><td>{r.supplier.name}</td><td>{r.supplier.country}</td><td>${r.supplier.unitPriceUsd.toFixed(2)}</td><td>{r.supplier.incoterm}</td><td>{mxn2(r.landedUnitMxn)}</td><td className="tiny">{r.verification}</td></tr>)}</tbody>
          </table>
          {cheapestPriceIsMisleading(rows) && <p className="tiny warn">El precio unitario más bajo no gana por costo total.</p>}
        </li>
        <li>
          <h3><span className="n">5</span> Costo puesto y rentabilidad <span className="tiny muted">AG-25…AG-27</span></h3>
          <p className="small">{winner.name} ({winner.country}, {winner.incoterm}) × {win.orderQty} u = <b>{mxn(lc.totalMxn)}</b> ({mxn2(lc.perUnitMxn)}/u con IVA de importación). Precio {mxn(price)} → margen bruto <b>{pct(ue.grossMarginPct)}</b>, contribución {mxn2(ue.contributionMxn)}/u, equilibrio {ue.breakEvenUnits ?? '—'} u. Entrega: <Tag tone={dv.under30Claim ? 'ok' : 'warn'}>{dv.label}</Tag></p>
        </li>
        <li>
          <h3><span className="n">6</span> Recomendación al comerciante <span className="tiny muted">AG-28…AG-30</span></h3>
          <p className="small">{recommend ? <Tag tone="ok">RECOMENDAR PRUEBA PILOTO</Tag> : <Tag tone="warn">NO RECOMENDAR AÚN</Tag>} {recommend ? `Borrador de ficha con precio ${mxn(price)}; pedido piloto de ${win.orderQty} u sujeto a muestra aprobada.` : 'Falta score ≥ 50, contribución positiva o proveedor con evidencia verificada.'}</p>
          <p className="tiny muted">Siguiente paso humano: aprobar RFQ y borrador. Nada se compra ni se publica automáticamente.</p>
        </li>
      </ol>
    </div>
  );
}
