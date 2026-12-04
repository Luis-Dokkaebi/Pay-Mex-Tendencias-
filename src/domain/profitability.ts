// Mejora 4 — Rentabilidad: margen, contribución, punto de equilibrio, escenarios,
// sensibilidad y Monte Carlo sobre el costo puesto en México.
import { seededRng } from '../engine/driver';
import { computeLandedCost, type LandedCostInput } from './landedCost';

export interface ProfitInput {
  landed: LandedCostInput;
  priceInclIvaMxn: number; // precio de venta al público con IVA
  expectedDemandUnits: number; // unidades vendidas esperadas en el horizonte
  marketplaceFeeRate: number; // comisión del canal de venta sobre precio neto
  paymentGatewayRate: number; // pasarela de cobro al cliente sobre precio neto
  adsPerUnitMxn: number; // adquisición por unidad vendida
  fixedCostsMxn: number; // costos fijos del horizonte (fotos, fichas, operación)
  saleIvaRate: number;
}

export interface UnitEconomics {
  unitCostMxn: number; // costo puesto sin IVA de importación (acreditable)
  netPriceMxn: number;
  grossMarginPct: number;
  variableCostMxn: number;
  contributionMxn: number;
  contributionPct: number;
  breakEvenUnits: number | null;
  breakEvenNote: string;
}

const r2 = (x: number): number => Math.round(x * 100) / 100;

export function unitCostExIva(landed: LandedCostInput): number {
  const lc = computeLandedCost(landed);
  const iva = lc.lines.find((l) => l.key === 'iva')?.mxn ?? 0;
  return (lc.totalMxn - iva) / landed.qty;
}

export function validateProfitInput(p: ProfitInput): void {
  const nonNeg = [p.expectedDemandUnits, p.marketplaceFeeRate, p.paymentGatewayRate, p.adsPerUnitMxn, p.fixedCostsMxn, p.saleIvaRate];
  if (!(p.priceInclIvaMxn > 0) || nonNeg.some((x) => !Number.isFinite(x) || x < 0)) throw new Error('Entrada de rentabilidad inválida');
  if (p.marketplaceFeeRate + p.paymentGatewayRate >= 1) throw new Error('Comisiones ≥ 100% del precio');
}

export function unitEconomics(p: ProfitInput): UnitEconomics {
  validateProfitInput(p);
  const unitCost = unitCostExIva(p.landed);
  const net = p.priceInclIvaMxn / (1 + p.saleIvaRate);
  const variable = net * (p.marketplaceFeeRate + p.paymentGatewayRate) + p.adsPerUnitMxn;
  const contribution = net - unitCost - variable;
  const breakEvenUnits = contribution > 0 ? Math.ceil(p.fixedCostsMxn / contribution) : null;
  return {
    unitCostMxn: r2(unitCost),
    netPriceMxn: r2(net),
    grossMarginPct: r2((net - unitCost) / net),
    variableCostMxn: r2(variable),
    contributionMxn: r2(contribution),
    contributionPct: r2(contribution / net),
    breakEvenUnits,
    breakEvenNote: breakEvenUnits === null ? 'Sin punto de equilibrio: la contribución por unidad no es positiva' : `Cubre costos fijos con ${breakEvenUnits} u vendidas`,
  };
}

/** Resultado de caja del horizonte: se compra todo el pedido, se vende la demanda (tope: pedido). */
export function horizonProfit(p: ProfitInput): number {
  const ue = unitEconomics(p);
  const sold = Math.min(p.expectedDemandUnits, p.landed.qty);
  return r2(sold * (ue.netPriceMxn - ue.variableCostMxn) - p.landed.qty * ue.unitCostMxn - p.fixedCostsMxn);
}

export interface Shock {
  fx: number; // multiplicador tipo de cambio
  freight: number; // multiplicador flete
  demand: number; // multiplicador demanda
  price: number; // multiplicador precio
}

export function applyShock(p: ProfitInput, s: Shock): ProfitInput {
  return {
    ...p,
    landed: { ...p.landed, fxMxnPerUsd: p.landed.fxMxnPerUsd * s.fx, intlFreightUsd: p.landed.intlFreightUsd * s.freight },
    expectedDemandUnits: p.expectedDemandUnits * s.demand,
    priceInclIvaMxn: p.priceInclIvaMxn * s.price,
  };
}

export const SCENARIOS: Record<'conservador' | 'base' | 'optimista', Shock> = {
  conservador: { fx: 1.08, freight: 1.25, demand: 0.7, price: 0.93 },
  base: { fx: 1, freight: 1, demand: 1, price: 1 },
  optimista: { fx: 0.96, freight: 0.9, demand: 1.15, price: 1.05 },
};

export interface ScenarioResult {
  name: keyof typeof SCENARIOS;
  shock: Shock;
  economics: UnitEconomics;
  profitMxn: number;
}

export function scenarios(p: ProfitInput): ScenarioResult[] {
  return (Object.keys(SCENARIOS) as (keyof typeof SCENARIOS)[]).map((name) => {
    const shocked = applyShock(p, SCENARIOS[name]);
    return { name, shock: SCENARIOS[name], economics: unitEconomics(shocked), profitMxn: horizonProfit(shocked) };
  });
}

export interface SensitivityBar {
  driver: keyof Shock;
  label: string;
  lowProfit: number; // con −delta
  highProfit: number; // con +delta
  swing: number;
}

const DRIVER_LABEL: Record<keyof Shock, string> = { fx: 'Tipo de cambio', freight: 'Flete internacional', demand: 'Demanda', price: 'Precio de venta' };

/** Tornado: variación de la utilidad del horizonte ante ±delta en cada variable, ordenado por impacto. */
export function sensitivity(p: ProfitInput, delta = 0.1): SensitivityBar[] {
  const one: Shock = { fx: 1, freight: 1, demand: 1, price: 1 };
  return (Object.keys(DRIVER_LABEL) as (keyof Shock)[])
    .map((driver) => {
      const lowProfit = horizonProfit(applyShock(p, { ...one, [driver]: 1 - delta }));
      const highProfit = horizonProfit(applyShock(p, { ...one, [driver]: 1 + delta }));
      return { driver, label: DRIVER_LABEL[driver], lowProfit, highProfit, swing: r2(Math.abs(highProfit - lowProfit)) };
    })
    .sort((a, b) => b.swing - a.swing);
}

export interface MonteCarloResult {
  runs: number;
  p5: number;
  p50: number;
  p95: number;
  probLoss: number;
  histogram: { from: number; to: number; count: number }[];
}

/** Monte Carlo reproducible (semilla). Distribuciones supuestas y visibles en la UI. */
export function monteCarlo(p: ProfitInput, runs = 2000, seed = 42): MonteCarloResult {
  const rng = seededRng(seed);
  const normal = () => Math.sqrt(-2 * Math.log(rng() || 1e-9)) * Math.cos(2 * Math.PI * rng());
  const profits: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const shock: Shock = {
      fx: Math.max(0.7, 1 + 0.06 * normal()),
      freight: 0.85 + rng() * 0.55,
      demand: 0.6 + rng() * 0.6,
      price: 0.9 + rng() * 0.15,
    };
    profits.push(horizonProfit(applyShock(p, shock)));
  }
  const sorted = [...profits].sort((a, b) => a - b);
  const q = (x: number) => sorted[Math.min(sorted.length - 1, Math.floor(x * sorted.length))];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const bins = 12;
  const width = (max - min) / bins || 1;
  const histogram = Array.from({ length: bins }, (_, b) => ({ from: r2(min + b * width), to: r2(min + (b + 1) * width), count: 0 }));
  sorted.forEach((v) => {
    histogram[Math.min(bins - 1, Math.floor((v - min) / width))].count += 1;
  });
  return { runs, p5: q(0.05), p50: q(0.5), p95: q(0.95), probLoss: r2(profits.filter((v) => v < 0).length / runs), histogram };
}

export const MONTE_CARLO_ASSUMPTIONS = [
  'Tipo de cambio: normal, σ 6% sobre el supuesto',
  'Flete: uniforme entre −15% y +40%',
  'Demanda: uniforme entre 60% y 120% de lo esperado',
  'Precio: uniforme entre −10% y +5%',
];
