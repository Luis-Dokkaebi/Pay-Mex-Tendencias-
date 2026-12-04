// Cifras que aparecen en el video. Se calculan con los mismos módulos de dominio
// que usa la app: nada se escribe a mano. Todas son DEMO (datos ficticios).
import { AGENTS, LAYERS, type LayerId } from '../data/agents';
import { CREATORS, DEMO_AS_OF, PRODUCTS } from '../data/demo';
import { BACKTEST_SPLIT, LEARNING_RECORDS } from '../data/operations';
import { influencerProfile, opportunityFor } from '../data/radar';
import { backtest, joinRecords } from '../domain/governance';
import { rankCreators } from '../domain/influencers';
import { computeLandedCost, DEFAULT_ASSUMPTIONS, type CostLine } from '../domain/landedCost';
import { SHIPMENT_STAGES } from '../domain/logistics';
import { DEFAULT_WEIGHTS } from '../domain/opportunity';
import { unitEconomics } from '../domain/profitability';
import { compareSuppliers } from '../domain/suppliers';

export const HERO_PRODUCT_ID = 'p1';

export interface CostGroup {
  label: string;
  mxn: number;
}

export interface VideoFacts {
  asOf: string;
  agentCount: number;
  layerCounts: { id: LayerId; name: string; color: string; count: number }[];
  weights: { key: string; label: string; weight: number }[];
  topCreators: { handle: string; platform: string; score: number }[];
  hero: {
    name: string;
    emoji: string;
    score: number;
    supplierCountry: string;
    incoterm: string;
    unitPriceUsd: number;
    moq: number;
    qty: number;
    landedPerUnitMxn: number;
    landedTotalMxn: number;
    refPriceMxn: number;
    grossMarginPct: number;
    supplierCount: number;
    countries: string[];
    intentShare: number | null;
    commentsAnalyzed: number;
    creator: string;
    creatorPlatform: string;
    caption: string;
    comments: { text: string; kind: string }[];
  };
  customs: CostGroup[];
  stages: readonly string[];
  backtest: { championBrier: number; challengerBrier: number; championPrAuc: number; challengerPrAuc: number; passed: boolean };
}

const WEIGHT_LABEL: Record<string, string> = {
  intent: 'Intención de compra', growth: 'Crecimiento', profit: 'Utilidad', demand: 'Demanda',
  creators: 'Creadores', persistence: 'Persistencia', supply: 'Abasto',
};

/** Agrupa las líneas de costo puesto como en una pantalla de despacho aduanal. */
export function groupCustoms(lines: readonly CostLine[]): CostGroup[] {
  const sum = (keys: string[]) => lines.filter((l) => keys.includes(l.key)).reduce((n, l) => n + l.mxn, 0);
  const groups: CostGroup[] = [
    { label: 'Valor de la mercancía', mxn: sum(['merch']) },
    { label: 'Fletes, seguro y origen', mxn: sum(['inland', 'freight', 'insurance']) },
    { label: 'IGI (arancel)', mxn: sum(['tariff']) },
    { label: 'DTA', mxn: sum(['dta']) },
    { label: 'IVA de importación', mxn: sum(['iva']) },
    { label: 'Agente aduanal y maniobras', mxn: sum(['broker', 'storage', 'handling']) },
    { label: 'Transporte nacional y última milla', mxn: sum(['domestic', 'lastMile']) },
    { label: 'Pago, divisa y contingencia', mxn: sum(['paymentFee', 'fxSpread', 'contingency']) },
  ];
  return groups.filter((g) => g.mxn > 0);
}

/** Un comentario por tipo, con la intención de compra primero: así el video muestra el filtro. */
export function pickComments(list: readonly { text: string; analysis: { kind: string } }[]): { text: string; kind: string }[] {
  const order = ['intención de compra', 'pregunta de compra', 'objeción', 'queja', 'elogio'];
  return order.flatMap((kind) => list.filter((c) => c.analysis.kind === kind).slice(0, kind === 'intención de compra' ? 2 : 1).map((c) => ({ text: c.text, kind })));
}

export function buildFacts(): VideoFacts {
  const p = PRODUCTS.find((x) => x.id === HERO_PRODUCT_ID) ?? PRODUCTS[0];
  const rows = compareSuppliers(p.suppliers, { qty: p.orderQty, asOf: DEMO_AS_OF });
  const win = rows[0];
  const s = p.suppliers.find((x) => x.id === win.supplier.id) ?? p.suppliers[0];
  const landedInput = { ...DEFAULT_ASSUMPTIONS, unitPriceUsd: s.unitPriceUsd, qty: win.orderQty, incoterm: s.incoterm };
  const lc = computeLandedCost(landedInput);
  const price = Math.round((p.refPriceMxn[0] + p.refPriceMxn[1]) / 2);
  const ue = unitEconomics({ landed: landedInput, priceInclIvaMxn: price, expectedDemandUnits: Math.round(p.orderQty * 0.85), marketplaceFeeRate: 0.15, paymentGatewayRate: 0.035, adsPerUnitMxn: 25, fixedCostsMxn: 15000, saleIvaRate: 0.16 });
  const profile = influencerProfile(CREATORS.find((c) => c.productId === p.id)?.handle ?? '');
  const bt = backtest(joinRecords(LEARNING_RECORDS.predictions, LEARNING_RECORDS.outcomes), BACKTEST_SPLIT);
  const layerIds = Object.keys(LAYERS) as LayerId[];

  return {
    asOf: DEMO_AS_OF,
    agentCount: AGENTS.length,
    layerCounts: layerIds.map((id) => ({ id, name: LAYERS[id].name, color: LAYERS[id].color, count: AGENTS.filter((a) => a.layer === id).length })),
    weights: Object.entries(DEFAULT_WEIGHTS).map(([key, weight]) => ({ key, label: WEIGHT_LABEL[key] ?? key, weight })),
    topCreators: rankCreators(CREATORS).slice(0, 3).map((c) => ({ handle: c.handle, platform: c.platform, score: c.score })),
    hero: {
      name: p.name,
      emoji: p.emoji,
      score: opportunityFor(p).score,
      supplierCountry: s.country,
      incoterm: s.incoterm,
      unitPriceUsd: s.unitPriceUsd,
      moq: s.moq,
      qty: win.orderQty,
      landedPerUnitMxn: lc.perUnitMxn,
      landedTotalMxn: lc.totalMxn,
      refPriceMxn: price,
      grossMarginPct: ue.grossMarginPct,
      supplierCount: p.suppliers.length,
      countries: [...new Set(PRODUCTS.flatMap((x) => x.suppliers.map((y) => y.country)))],
      intentShare: profile?.highIntentShare ?? null,
      commentsAnalyzed: profile?.comments.length ?? 0,
      creator: profile?.creator.handle ?? '',
      creatorPlatform: profile?.creator.platform ?? '',
      caption: profile?.posts[0]?.post.caption ?? '',
      comments: pickComments(profile?.comments ?? []),
    },
    customs: groupCustoms(lc.lines),
    stages: SHIPMENT_STAGES,
    backtest: { championBrier: bt.champion.brier, challengerBrier: bt.challenger.brier, championPrAuc: bt.champion.prAuc, challengerPrAuc: bt.challenger.prAuc, passed: bt.passed },
  };
}
