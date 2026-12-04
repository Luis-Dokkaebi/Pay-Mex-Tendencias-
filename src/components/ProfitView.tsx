// Mejora 4 — Costo puesto y rentabilidad: desglose completo, precio, margen,
// contribución, punto de equilibrio, escenarios, sensibilidad (tornado) y Monte Carlo.
import { useMemo, useState } from 'react';
import { PRODUCTS } from '../data/demo';
import { computeLandedCost, DEFAULT_ASSUMPTIONS, incotermNote, type LandedCostInput } from '../domain/landedCost';
import { MONTE_CARLO_ASSUMPTIONS, monteCarlo, scenarios, sensitivity, unitEconomics, type ProfitInput } from '../domain/profitability';
import { compareSuppliers } from '../domain/suppliers';
import { DEMO_AS_OF } from '../data/demo';
import { DemoBadge, Tag } from './Panel';
import { Field, mxn, mxn2, Notice, pct } from './ui';

const num = (v: number, min: number, max: number, fallback: number) => (Number.isFinite(v) && v >= min && v <= max ? v : fallback);

export function ProfitView({ productId, onSelect }: { productId?: string; onSelect: (id: string) => void }) {
  const p = PRODUCTS.find((x) => x.id === productId) ?? PRODUCTS[0];
  const best = compareSuppliers(p.suppliers, { qty: p.orderQty, asOf: DEMO_AS_OF })[0];
  const [supplierId, setSupplierId] = useState(best.supplier.id);
  const initialQty = Math.max(p.orderQty, best.supplier.moq);
  const [qty, setQty] = useState(initialQty);
  const [fx, setFx] = useState(DEFAULT_ASSUMPTIONS.fxMxnPerUsd);
  const [tariff, setTariff] = useState(DEFAULT_ASSUMPTIONS.tariffRate * 100);
  const [freight, setFreight] = useState(DEFAULT_ASSUMPTIONS.intlFreightUsd);
  const [price, setPrice] = useState(Math.round((p.refPriceMxn[0] + p.refPriceMxn[1]) / 2));
  const [demand, setDemand] = useState(Math.round(initialQty * 0.85));
  const [fee, setFee] = useState(15);
  const [ads, setAds] = useState(25);
  const [fixed, setFixed] = useState(15000);
  const s = p.suppliers.find((x) => x.id === supplierId) ?? best.supplier;
  const safeQty = Math.round(num(qty, 1, 100000, p.orderQty));

  const landed: LandedCostInput = {
    ...DEFAULT_ASSUMPTIONS,
    unitPriceUsd: s.unitPriceUsd,
    qty: Math.max(safeQty, s.moq),
    incoterm: s.incoterm,
    fxMxnPerUsd: num(fx, 1, 100, 18),
    tariffRate: num(tariff, 0, 100, 15) / 100,
    intlFreightUsd: num(freight, 0, 100000, 650),
  };
  const input: ProfitInput = {
    landed,
    priceInclIvaMxn: num(price, 1, 1_000_000, 100),
    expectedDemandUnits: Math.round(num(demand, 0, 1_000_000, 0)),
    marketplaceFeeRate: num(fee, 0, 60, 15) / 100,
    paymentGatewayRate: 0.035,
    adsPerUnitMxn: num(ads, 0, 10000, 0),
    fixedCostsMxn: num(fixed, 0, 10_000_000, 0),
    saleIvaRate: 0.16,
  };
  const lc = computeLandedCost(landed);
  const ue = unitEconomics(input);
  const sc = scenarios(input);
  const tornado = sensitivity(input);
  const mc = useMemo(() => monteCarlo(input, 2000, 42), [JSON.stringify(input)]); // eslint-disable-line react-hooks/exhaustive-deps
  const maxLine = Math.max(...lc.lines.map((l) => l.mxn), 1);
  const maxSwing = Math.max(...tornado.map((t) => Math.max(Math.abs(t.lowProfit), Math.abs(t.highProfit))), 1);
  const maxBin = Math.max(...mc.histogram.map((h) => h.count), 1);

  return (
    <div className="view profit-view">
      <header className="view-head">
        <h2>Costo de importación y rentabilidad <DemoBadge /></h2>
        <p className="muted small">Cálculo en vivo con supuestos editables. Impuestos y fletes son <b>estimaciones</b> hasta confirmar fracción arancelaria con agente aduanal y tarifas con el transportista.</p>
      </header>

      <div className="row wrap gap controls">
        <Field label="Producto"><select value={p.id} onChange={(e) => onSelect(e.target.value)}>{PRODUCTS.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.name}</option>)}</select></Field>
        <Field label="Proveedor"><select value={s.id} onChange={(e) => setSupplierId(e.target.value)}>{p.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.country} · {x.incoterm}</option>)}</select></Field>
        <Field label="Cantidad"><input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
        <Field label="MXN/USD"><input type="number" step="0.1" value={fx} onChange={(e) => setFx(Number(e.target.value))} /></Field>
        <Field label="Arancel IGI %"><input type="number" step="1" value={tariff} onChange={(e) => setTariff(Number(e.target.value))} /></Field>
        <Field label="Flete intl. USD"><input type="number" step="50" value={freight} onChange={(e) => setFreight(Number(e.target.value))} /></Field>
        <Field label="Precio venta c/IVA"><input type="number" step="10" value={price} onChange={(e) => setPrice(Number(e.target.value))} /></Field>
        <Field label="Demanda esperada (u)"><input type="number" step="10" value={demand} onChange={(e) => setDemand(Number(e.target.value))} /></Field>
        <Field label="Comisión canal %"><input type="number" step="1" value={fee} onChange={(e) => setFee(Number(e.target.value))} /></Field>
        <Field label="Publicidad MXN/u"><input type="number" step="5" value={ads} onChange={(e) => setAds(Number(e.target.value))} /></Field>
        <Field label="Costos fijos MXN"><input type="number" step="1000" value={fixed} onChange={(e) => setFixed(Number(e.target.value))} /></Field>
      </div>
      {safeQty < s.moq && <Notice tone="warn" text={`Cantidad bajo el MOQ del proveedor (${s.moq} u): el costo se calcula a ${s.moq} u.`} />}

      <div className="grid2">
        <section className="card">
          <h3>Costo puesto en México — {s.incoterm}</h3>
          <p className="tiny muted">{incotermNote(s.incoterm)}</p>
          <table className="tbl cost-tbl">
            <thead><tr><th>Componente</th><th>MXN</th><th /><th>Dato</th></tr></thead>
            <tbody>
              {lc.lines.map((l) => (
                <tr key={l.key}>
                  <td>{l.label}</td>
                  <td className="num">{mxn(l.mxn)}</td>
                  <td className="barcell"><div className="bar"><i style={{ width: `${(l.mxn / maxLine) * 100}%` }} /></div></td>
                  <td><Tag tone={l.tag === 'incluido en Incoterm' ? 'muted' : l.tag === 'confirmado' ? 'ok' : 'warn'}>{l.tag}</Tag></td>
                </tr>
              ))}
              <tr className="total"><td>Total</td><td className="num">{mxn(lc.totalMxn)}</td><td /><td>{mxn2(lc.perUnitMxn)}/u</td></tr>
            </tbody>
          </table>
          <details className="assumptions"><summary>Supuestos ({lc.assumptions.length})</summary><ul>{lc.assumptions.map((a) => <li key={a} className="tiny">{a}</li>)}</ul></details>
        </section>

        <section className="card">
          <h3>Economía unitaria</h3>
          <dl className="metrics">
            <dt>Costo unitario (sin IVA acreditable)</dt><dd>{mxn2(ue.unitCostMxn)}</dd>
            <dt>Precio neto (sin IVA)</dt><dd>{mxn2(ue.netPriceMxn)}</dd>
            <dt>Margen bruto</dt><dd className={ue.grossMarginPct >= 0.3 ? 'up' : 'down'}>{pct(ue.grossMarginPct, 1)}</dd>
            <dt>Costos variables de venta/u</dt><dd>{mxn2(ue.variableCostMxn)}</dd>
            <dt>Contribución/u</dt><dd className={ue.contributionMxn > 0 ? 'up' : 'down'}>{mxn2(ue.contributionMxn)} ({pct(ue.contributionPct, 1)})</dd>
            <dt>Punto de equilibrio</dt><dd>{ue.breakEvenUnits === null ? '—' : `${ue.breakEvenUnits} u`}</dd>
          </dl>
          <p className="tiny muted">{ue.breakEvenNote}. Pasarela 3.5% e IVA de venta 16% (supuestos).</p>

          <h4>Escenarios</h4>
          <table className="tbl">
            <thead><tr><th>Escenario</th><th>FX</th><th>Flete</th><th>Demanda</th><th>Precio</th><th>Margen</th><th>Resultado de caja</th></tr></thead>
            <tbody>
              {sc.map((x) => (
                <tr key={x.name}>
                  <td><b>{x.name}</b></td>
                  <td>×{x.shock.fx}</td><td>×{x.shock.freight}</td><td>×{x.shock.demand}</td><td>×{x.shock.price}</td>
                  <td>{pct(x.economics.grossMarginPct)}</td>
                  <td className={x.profitMxn >= 0 ? 'up' : 'down'}>{mxn(x.profitMxn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tiny muted">Resultado de caja del horizonte: ventas esperadas (tope: unidades compradas) − compra completa − costos fijos. El inventario no vendido cuenta como costo.</p>
        </section>
      </div>

      <div className="grid2">
        <section className="card">
          <h3>Sensibilidad ±10% (tornado)</h3>
          <div className="tornado">
            {tornado.map((t) => (
              <div key={t.driver} className="t-row">
                <span className="tiny">{t.label}</span>
                <div className="t-bar">
                  <i className="neg" style={{ width: `${(Math.abs(Math.min(t.lowProfit, t.highProfit) - sc[1].profitMxn) / maxSwing) * 50}%` }} />
                  <i className="pos" style={{ width: `${(Math.abs(Math.max(t.lowProfit, t.highProfit) - sc[1].profitMxn) / maxSwing) * 50}%` }} />
                </div>
                <span className="tiny num">{mxn(t.swing)}</span>
              </div>
            ))}
          </div>
          <p className="tiny muted">Variación de la utilidad del horizonte cuando cada variable sube o baja 10% (las demás fijas). Ordenado por impacto.</p>
        </section>
        <section className="card">
          <h3>Monte Carlo ({mc.runs.toLocaleString('es-MX')} simulaciones, semilla 42)</h3>
          <div className="histo" role="img" aria-label="Distribución simulada de utilidad">
            {mc.histogram.map((h) => <i key={h.from} className={h.to <= 0 ? 'neg' : 'pos'} style={{ height: `${(h.count / maxBin) * 100}%` }} title={`${mxn(h.from)} a ${mxn(h.to)}: ${h.count}`} />)}
          </div>
          <dl className="metrics">
            <dt>P5</dt><dd>{mxn(mc.p5)}</dd><dt>Mediana</dt><dd>{mxn(mc.p50)}</dd><dt>P95</dt><dd>{mxn(mc.p95)}</dd>
            <dt>Probabilidad de pérdida</dt><dd className={mc.probLoss > 0.2 ? 'down' : 'up'}>{pct(mc.probLoss)}</dd>
          </dl>
          <ul className="tiny muted">{MONTE_CARLO_ASSUMPTIONS.map((a) => <li key={a}>{a}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}
