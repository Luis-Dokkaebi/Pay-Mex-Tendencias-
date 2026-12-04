import { describe, expect, test } from 'vitest';
import { classifyComment, detectAnomalies, detectSponsorship, engagementBreakdown, evidenceQuality, mentionGrowth, resolveProduct, summarizeComments } from './social';
import { betaUpdate, DEFAULT_WEIGHTS, holtForecast, normalizeWeights, opportunityScore, type OpportunityInputs, type Penalties } from './opportunity';
import { cheapestPriceIsMisleading, compareSuppliers, createRfq, decideRfq, verificationStatus, type SupplierQuote } from './suppliers';
import { computeLandedCost, DEFAULT_ASSUMPTIONS } from './landedCost';
import { horizonProfit, monteCarlo, scenarios, sensitivity, unitEconomics, type ProfitInput } from './profitability';
import { convertUsdToMxn, reconcile } from './payments';
import { completeStage, createShipment, currentStageIndex, dossierCompleteness, raiseException, resolveException } from './logistics';
import { backtest, driftReport, evaluate, govern, GovernanceError, joinRecords, psi, signalUsefulness, type Registry } from './governance';
import { PRODUCT_CATALOG } from '../data/social';
import { LEARNING_RECORDS, BACKTEST_SPLIT, INITIAL_REGISTRY, RECENT_FROM } from '../data/operations';
import { PRODUCTS } from '../data/demo';
import { INTEGRATIONS } from '../data/integrations';
import { opportunityFor, influencerProfile } from '../data/radar';

describe('Mejora 1 — comentarios por intención, no solo sentimiento', () => {
  test('distingue intención alta, pregunta de compra, objeción y queja', () => {
    expect(classifyComment('lo quiero!!').intent).toBe('alta');
    expect(classifyComment('¿Dónde lo compro en Monterrey?').kind).toBe('intención de compra');
    expect(classifyComment('¿cuánto cuesta?')).toMatchObject({ kind: 'pregunta de compra', intent: 'media' });
    expect(classifyComment('se ve muy caro')).toMatchObject({ kind: 'objeción', hasObjection: true, intent: 'ninguna' });
    expect(classifyComment('nunca llegó mi pedido').kind).toBe('queja');
  });

  test('un elogio positivo no se cuenta como intención de compra', () => {
    const a = classifyComment('me encanta, qué bonito');
    expect(a.sentiment).toBe('positivo');
    expect(a.intent).toBe('ninguna');
  });

  test('intención con objeción conserva ambas señales', () => {
    const a = classifyComment('lo quiero pero está muy caro');
    expect(a.intent).toBe('alta');
    expect(a.hasObjection).toBe(true);
  });

  test('resume proporciones por tipo', () => {
    const s = summarizeComments(['lo quiero', 'me encanta', '¿precio?', 'muy caro']);
    expect(s.highIntentShare).toBe(0.25);
    expect(s.anyIntentShare).toBe(0.5);
    expect(s.objections).toBe(1);
  });

  test('resuelve variantes y marcas al producto; ambiguo devuelve null', () => {
    expect(resolveProduct('mi blender portátil favorito', PRODUCT_CATALOG)?.productId).toBe('p1');
    expect(resolveProduct('Moon lamp para regalo', PRODUCT_CATALOG)?.productId).toBe('p2');
    expect(resolveProduct('este gadget de cocina', PRODUCT_CATALOG)).toBeNull();
  });

  test('métricas separadas: sin vistas no se inventa una tasa', () => {
    const b = engagementBreakdown({ views: null, likes: 800, comments: 140, shares: 90 }, 20);
    expect(b.likeRate).toBeNull();
    expect(b.intentCommentRate).toBeCloseTo(20 / 140);
  });

  test('patrocinio: etiqueta de plataforma > hashtag > desconocido', () => {
    expect(detectSponsorship('hola', true)).toMatch(/plataforma/);
    expect(detectSponsorship('mi rutina #publi', null)).toMatch(/texto/);
    expect(detectSponsorship('mi rutina', null)).toBe('no determinable');
  });

  test('crecimiento semanal y detección de picos atípicos', () => {
    const series = [10, 10, 11, 10, 9, 10, 11, 10, 10, 11, 12, 60, 11, 12];
    expect(mentionGrowth(series).weeklyChangePct).toBeGreaterThan(0);
    expect(detectAnomalies(series).map((a) => a.index)).toEqual([11]);
  });

  test('calidad de evidencia: datos demo nunca son "alta"', () => {
    expect(evidenceQuality({ postId: 'x', url: null, date: '2026-12-01', metricsSource: 'demo' })).toBe('baja');
    expect(evidenceQuality({ postId: 'x', url: null, date: '2026-12-01', metricsSource: 'API oficial' })).toBe('alta');
  });

  test('ficha de influencer incluye limitaciones y no atribuye ventas', () => {
    const p = influencerProfile('@demo_cocina_rapida')!;
    expect(p.posts.length).toBeGreaterThan(0);
    expect(p.limitations.join(' ')).toMatch(/No se atribuyen ventas/);
  });
});

describe('Mejora 2 — Opportunity Score', () => {
  const inputs: OpportunityInputs = { purchaseIntentShare: 0.3, mentionGrowthPct: 100, marginPct: 35, searchGrowthPct: 60, marketplaceMomentum: 0.5, creatorQuality: 0.7, creatorDiversity: 20, persistenceWeeks: 4, supplierViability: 0.7 };
  const none: Penalties = { saturation: 0, supplierRisk: 0, regulation: 0, quality: 0, logistics: 0 };

  test('pesos por defecto del prompt suman 100', () => {
    expect(Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  test('aportes suman la base; penalizaciones restan y se explican', () => {
    const r = opportunityScore(inputs, none);
    expect(r.factors.reduce((a, f) => a + f.points, 0)).toBeCloseTo(r.base, 0);
    const pen = opportunityScore(inputs, { ...none, saturation: 1, regulation: 1 });
    expect(pen.score).toBe(Math.round(r.base - 25));
    expect(pen.disclaimer).toMatch(/no es una probabilidad/);
  });

  test('pesos configurables se normalizan y se rechazan negativos', () => {
    const w = normalizeWeights({ ...DEFAULT_WEIGHTS, intent: 40 });
    expect(Object.values(w).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(() => normalizeWeights({ ...DEFAULT_WEIGHTS, intent: -1 })).toThrow();
  });

  test('Holt: intervalo se ensancha con el horizonte', () => {
    const f = holtForecast([10, 12, 13, 15, 16, 18, 21, 22, 24, 27]);
    expect(f[2].high - f[2].low).toBeGreaterThan(f[0].high - f[0].low);
    expect(f[0].mid).toBeGreaterThan(20);
  });

  test('Bayes: más evidencia favorable sube P(tasa > umbral)', () => {
    const weak = betaUpdate(2, 8, 3, 10, 0.25);
    const strong = betaUpdate(2, 8, 30, 100, 0.25);
    expect(strong.probAbove).toBeGreaterThan(weak.probAbove);
    expect(strong.low).toBeLessThan(strong.mean);
    expect(strong.high).toBeGreaterThan(strong.mean);
  });

  test('el Radar calcula score para los 7 productos demo', () => {
    expect(PRODUCTS).toHaveLength(7);
    PRODUCTS.forEach((p) => {
      const o = opportunityFor(p);
      expect(o.score).toBeGreaterThanOrEqual(0);
      expect(o.score).toBeLessThanOrEqual(100);
    });
  });
});

describe('Mejora 3 — Supplier Brain', () => {
  test('"verificado" exige evidencia verificada, no declarada', () => {
    expect(verificationStatus([{ type: 'licencia comercial', status: 'declarado', date: null, source: 'x' }])).toBe('no verificado');
    expect(verificationStatus([{ type: 'licencia comercial', status: 'verificado', date: 'd', source: 'x' }])).toBe('verificación parcial');
    expect(
      verificationStatus([
        { type: 'licencia comercial', status: 'verificado', date: 'd', source: 'x' },
        { type: 'muestra evaluada', status: 'verificado', date: 'd', source: 'x' },
      ]),
    ).toBe('verificado con documentos');
  });

  test('todos los proveedores demo derivan su verificación de la evidencia', () => {
    PRODUCTS.flatMap((p) => p.suppliers).forEach((s) => expect(s.verification).toBe(verificationStatus(s.evidence)));
  });

  test('compara por costo total puesto: el precio más bajo no siempre gana', () => {
    const tote = PRODUCTS.find((p) => p.id === 'p7')!;
    const rows = compareSuppliers(tote.suppliers, { qty: 1000, asOf: '2026-12-03' });
    expect(rows.map((r) => r.landedRank)).toEqual([1, 2, 3, 4]);
    expect(rows[0].supplier.country).not.toBe('China');
    expect(cheapestPriceIsMisleading(rows)).toBe(true);
  });

  test('MOQ: cantidad menor se calcula al MOQ y se marca', () => {
    const s: SupplierQuote = { id: 'x', name: 'x', country: 'Vietnam', unitPriceUsd: 2, moq: 500, incoterm: 'FOB', productionDays: [5, 9], risks: [], validUntil: '2026-01-01', evidence: [] };
    const [r] = compareSuppliers([s], { qty: 100, asOf: '2026-12-03' });
    expect(r.belowMoq).toBe(true);
    expect(r.orderQty).toBe(500);
    expect(r.quoteExpired).toBe(true);
  });

  test('RFQ: validación, aprobación humana y nunca "enviada"', () => {
    const rfq = createRfq({ productId: 'p1', productName: 'x', supplierIds: ['s1a'], qty: 500, specs: '400 ml, USB-C, 6 cuchillas', incoterm: 'FOB', destination: 'CDMX', requester: 'comprador demo' }, '2026-12-04T10:00:00Z');
    expect(rfq.status).toBe('borrador');
    expect(() => decideRfq(rfq, 'AG-23', true, 'now')).toThrow(/persona/);
    const ok = decideRfq(rfq, 'Ana (compras)', true, '2026-12-04T10:05:00Z');
    expect(ok.status).toMatch(/envío pendiente/);
    expect(() => createRfq({ ...rfq, specs: 'x' }, 'now')).toThrow();
  });
});

describe('Mejora 4 — costo puesto y rentabilidad', () => {
  const landed = { ...DEFAULT_ASSUMPTIONS, unitPriceUsd: 4.8, qty: 500, incoterm: 'FOB' as const };
  const base: ProfitInput = { landed, priceInclIvaMxn: 449, expectedDemandUnits: 450, marketplaceFeeRate: 0.15, paymentGatewayRate: 0.035, adsPerUnitMxn: 25, fixedCostsMxn: 8000, saleIvaRate: 0.16 };

  test('el desglose incluye manejo, transporte nacional, comisión de pago y divisa', () => {
    const keys = computeLandedCost(landed).lines.map((l) => l.key);
    ['handling', 'domestic', 'paymentFee', 'fxSpread', 'lastMile', 'contingency'].forEach((k) => expect(keys).toContain(k));
  });

  test('margen, contribución y punto de equilibrio coherentes', () => {
    const ue = unitEconomics(base);
    expect(ue.netPriceMxn).toBeCloseTo(449 / 1.16, 1);
    expect(ue.contributionMxn).toBeCloseTo(ue.netPriceMxn - ue.unitCostMxn - ue.variableCostMxn, 1);
    expect(ue.breakEvenUnits).toBe(Math.ceil(8000 / ue.contributionMxn));
  });

  test('sin contribución positiva no hay punto de equilibrio', () => {
    expect(unitEconomics({ ...base, priceInclIvaMxn: 120 }).breakEvenUnits).toBeNull();
  });

  test('escenarios ordenados: conservador < base < optimista', () => {
    const [c, b, o] = scenarios(base);
    expect(c.profitMxn).toBeLessThan(b.profitMxn);
    expect(b.profitMxn).toBeLessThan(o.profitMxn);
    expect(b.profitMxn).toBe(horizonProfit(base));
  });

  test('sensibilidad ordenada por impacto y Monte Carlo reproducible', () => {
    const s = sensitivity(base);
    expect(s[0].swing).toBeGreaterThanOrEqual(s[s.length - 1].swing);
    const a = monteCarlo(base, 500, 7);
    const b = monteCarlo(base, 500, 7);
    expect(a).toEqual(b);
    expect(a.p5).toBeLessThanOrEqual(a.p50);
    expect(a.p50).toBeLessThanOrEqual(a.p95);
    expect(a.histogram.reduce((x, h) => x + h.count, 0)).toBe(500);
  });
});

describe('Mejora 6 — pagos, divisas y logística', () => {
  test('conversión con diferencial y alerta de cotización vencida', () => {
    const q = { pair: 'USD/MXN' as const, rate: 18, asOf: '2026-12-01T12:00:00Z', source: 't', kind: 'indicativo (demo)' as const };
    const c = convertUsdToMxn(100, q, 0.01, '2026-12-03T12:00:00Z');
    expect(c.totalMxn).toBe(1818);
    expect(c.stale).toBe(true);
  });

  test('conciliación por referencia, parcial, sobrepago, sin pago y duplicados ignorados', () => {
    const r = reconcile(
      [{ id: 'a', reference: 'R1', amountMxn: 100 }, { id: 'b', reference: 'R2', amountMxn: 100 }, { id: 'c', reference: 'R3', amountMxn: 100 }, { id: 'd', reference: 'R4', amountMxn: 100 }],
      [
        { id: 'p1', reference: 'R1', amountMxn: 100, rail: 'spei', receivedAt: '' },
        { id: 'p2', reference: 'R2', amountMxn: 50, rail: 'spei', receivedAt: '' },
        { id: 'p2', reference: 'R2', amountMxn: 50, rail: 'spei', receivedAt: '' },
        { id: 'p3', reference: 'R3', amountMxn: 150, rail: 'spei', receivedAt: '' },
        { id: 'p4', reference: 'X', amountMxn: 10, rail: 'spei', receivedAt: '' },
      ],
    );
    expect(r.orders.map((o) => o.status)).toEqual(['conciliado', 'pago parcial', 'sobrepago', 'sin pago']);
    expect(r.duplicatesIgnored).toEqual(['p2']);
    expect(r.unmatchedPayments.map((p) => p.id)).toEqual(['p4']);
  });

  test('etapas en orden, con evidencia, aprobación humana y excepciones', () => {
    let s = createShipment('E1', 'x');
    s = completeStage(s, { date: 'd1', evidence: 'cotización recibida', responsible: 'AG-26' });
    expect(() => completeStage(s, { date: 'd2', evidence: 'firma ok', responsible: 'AG-30' })).toThrow(/persona/);
    expect(() => completeStage(s, { date: 'd2', evidence: '', responsible: 'Ana' })).toThrow(/evidencia/);
    s = completeStage(s, { date: 'd2', evidence: 'firma de aprobación', responsible: 'Ana' });
    s = raiseException(s, 'pago rechazado por banco');
    expect(() => completeStage(s, { date: 'd3', evidence: 'pago', responsible: 'PSP' })).toThrow(/excepción/);
    s = resolveException(s);
    s = completeStage(s, { date: 'd3', evidence: 'comprobante PSP', responsible: 'PSP' });
    expect(currentStageIndex(s)).toBe(3);
    expect(s.stages[2].exceptions).toEqual(['pago rechazado por banco']);
  });

  test('expediente: bloqueantes son los obligatorios pendientes', () => {
    const d = dossierCompleteness([
      { name: 'Factura', required: 'siempre', owner: 'proveedor', status: 'recibido' },
      { name: 'Pedimento', required: 'siempre', owner: 'agente aduanal', status: 'pendiente' },
      { name: 'NOM', required: 'si aplica', owner: 'importador', status: 'no aplica' },
    ]);
    expect(d).toMatchObject({ required: 2, received: 1, pct: 50, blocking: ['Pedimento'] });
  });
});

describe('Mejora 7 — aprendizaje gobernado', () => {
  const pairs = joinRecords(LEARNING_RECORDS.predictions, LEARNING_RECORDS.outcomes);

  test('evalúa con métricas de clasificación, pronóstico y operación', () => {
    const e = evaluate(pairs);
    expect(e.n).toBe(200);
    ['precision', 'recall', 'f1', 'prAuc', 'brier', 'maeUnits', 'rmseUnits', 'costErrorPct', 'onTimeRate', 'returnRate', 'cancelRate'].forEach((k) =>
      expect(Number.isFinite(e[k as keyof typeof e])).toBe(true),
    );
  });

  test('PSI: distribuciones iguales ≈ 0; desplazadas > 0.25', () => {
    const a = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    expect(psi(a, a)).toBeCloseTo(0, 3);
    expect(psi(a, a.map((x) => Math.min(0.99, x + 0.5)))).toBeGreaterThan(0.25);
    const recent = LEARNING_RECORDS.predictions.slice(RECENT_FROM);
    const sat = driftReport(LEARNING_RECORDS.predictions.slice(0, RECENT_FROM), recent).find((d) => d.feature === 'saturation')!;
    expect(sat.level).not.toBe('estable');
  });

  test('identifica señales útiles y engañosas', () => {
    const u = signalUsefulness(pairs);
    expect(u.find((x) => x.feature === 'intent')!.verdict).toBe('útil');
    expect(u.find((x) => x.feature === 'creators')!.verdict).toBe('engañosa');
  });

  test('backtest fuera de muestra separa entrenamiento y prueba por fecha', () => {
    const b = backtest(pairs, BACKTEST_SPLIT);
    expect(b.trainN + b.testN).toBe(200);
    expect(b.testN).toBeGreaterThan(20);
    expect(b.passed).toBe(true);
  });

  test('compuertas: sin backtest ni persona no se aprueba ni despliega; rollback restaura', () => {
    let r: Registry = INITIAL_REGISTRY;
    expect(() => govern(r, 'aprobar', 'trend-v1.4', 'humano:ana', 't')).toThrow(GovernanceError);
    r = govern(r, 'entrenar', 'trend-v1.4', 'AG-32', 't1');
    r = govern(r, 'backtest', 'trend-v1.4', 'AG-32', 't2', 'ok', true);
    expect(() => govern(r, 'aprobar', 'trend-v1.4', 'AG-32', 't3')).toThrow(/Auto-modificación/);
    expect(() => govern(r, 'desplegar', 'trend-v1.4', 'humano:ana', 't3')).toThrow(/aprobación/);
    r = govern(r, 'aprobar', 'trend-v1.4', 'humano:ana', 't3');
    r = govern(r, 'desplegar', 'trend-v1.4', 'humano:ana', 't4');
    expect(r.production).toBe('trend-v1.4');
    r = govern(r, 'rollback', 'trend-v1.4', 'humano:ana', 't5');
    expect(r.production).toBe('trend-v1.2');
    expect(r.audit.length).toBe(INITIAL_REGISTRY.audit.length + 5);
  });
});

describe('Integraciones — estados honestos', () => {
  test('ninguna integración externa figura como conectada sin prueba real', () => {
    INTEGRATIONS.filter((i) => i.status === 'CONECTADA Y VERIFICADA').forEach((i) => {
      expect(i.lastTest).not.toBeNull();
      expect(i.lastTest!.evidence).not.toMatch(/simulad/);
    });
    expect(INTEGRATIONS.filter((i) => i.status === 'CONECTADA Y VERIFICADA' && i.category !== 'IA, datos y orquestación')).toHaveLength(0);
  });

  test('cubre las 7 categorías y no inventa próximos hitos', () => {
    expect(new Set(INTEGRATIONS.map((i) => i.category)).size).toBe(7);
    INTEGRATIONS.forEach((i) => expect(i.nextMilestone).toBeNull());
  });
});
