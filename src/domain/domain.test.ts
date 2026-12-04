import { describe, expect, test } from 'vitest';
import { computeLandedCost, DEFAULT_ASSUMPTIONS } from './landedCost';
import { validateDelivery, type DeliveryEvidence } from './delivery';
import { creatorScore, rankCreators } from './influencers';
import { averagePrecision, brier, ece, mae, prf, rmse } from './learning';
import { forecast, trendScore } from './trend';

const allEvidence: DeliveryEvidence = { inventoryOrCapacity: true, preparationConfirmed: true, routeConfirmed: true, logisticsDataCurrent: true, customsPlanned: true, lastMileConfirmed: true };
const base = { ...DEFAULT_ASSUMPTIONS, unitPriceUsd: 5, qty: 100 };

describe('costo puesto en México', () => {
  test('FOB suma flete, seguro, arancel, DTA e IVA sobre valor en aduana', () => {
    const r = computeLandedCost({ ...base, incoterm: 'FOB' });
    const merch = 5 * 100 * 18;
    const freight = 650 * 18;
    const insurance = 0.005 * (merch + freight);
    const customs = merch + freight + insurance;
    expect(r.customsValueMxn).toBeCloseTo(customs, 1);
    expect(r.lines.find((l) => l.key === 'tariff')!.mxn).toBeCloseTo(customs * 0.15, 1);
    expect(r.lines.find((l) => l.key === 'iva')!.mxn).toBeCloseTo(0.16 * (customs * 1.158), 0);
    expect(r.perUnitMxn).toBeCloseTo(r.totalMxn / 100, 2);
  });

  test('CIF no vuelve a cobrar flete ni seguro', () => {
    const r = computeLandedCost({ ...base, incoterm: 'CIF' });
    expect(r.lines.find((l) => l.key === 'freight')!.mxn).toBe(0);
    expect(r.lines.find((l) => l.key === 'freight')!.tag).toBe('incluido en Incoterm');
  });

  test('EXW agrega costos en origen y es más caro que FOB al mismo precio', () => {
    const exw = computeLandedCost({ ...base, incoterm: 'EXW' });
    const fob = computeLandedCost({ ...base, incoterm: 'FOB' });
    expect(exw.lines.some((l) => l.key === 'inland')).toBe(true);
    expect(exw.totalMxn).toBeGreaterThan(fob.totalMxn);
  });

  test('DDP no suma impuestos ni agente aduanal', () => {
    const r = computeLandedCost({ ...base, incoterm: 'DDP' });
    ['tariff', 'dta', 'iva', 'broker'].forEach((k) => expect(r.lines.find((l) => l.key === k)!.mxn).toBe(0));
  });

  test('rechaza entradas inválidas', () => {
    expect(() => computeLandedCost({ ...base, qty: 0, incoterm: 'FOB' })).toThrow();
  });
});

describe('promesa de entrega', () => {
  const legs = [{ name: 'a', minDays: 5, maxDays: 10 }, { name: 'b', minDays: 3, maxDays: 8 }];
  test('solo afirma "menor a 30 días" con evidencia completa y máximo < 30', () => {
    expect(validateDelivery(allEvidence, legs).under30Claim).toBe(true);
    expect(validateDelivery({ ...allEvidence, customsPlanned: false }, legs).under30Claim).toBe(false);
    expect(validateDelivery(allEvidence, [...legs, { name: 'c', minDays: 10, maxDays: 15 }]).under30Claim).toBe(false);
  });
  test('sin evidencia muestra rango y "por confirmar"', () => {
    const v = validateDelivery({ ...allEvidence, routeConfirmed: false }, legs);
    expect(v.label).toBe('8–18 días · por confirmar');
    expect(v.missing).toHaveLength(1);
  });
});

describe('trend score', () => {
  const s = { mentionGrowthPct: 100, purchaseIntentShare: 0.3, creatorDiversity: 20, searchGrowthPct: 60, marketplaceMomentum: 0.5, persistenceWeeks: 3, saturation: 0.4, marginPct: 30 };
  test('es explicable: la suma de aportes coincide con el score', () => {
    const r = trendScore(s);
    expect(Math.round(r.contributions.reduce((a, c) => a + c.points, 0))).toBe(r.score);
    expect(r.disclaimer).toMatch(/no es probabilidad/);
  });
  test('la saturación penaliza', () => {
    expect(trendScore({ ...s, saturation: 0.9 }).score).toBeLessThan(trendScore(s).score);
  });
  test('el pronóstico ensancha la incertidumbre con el horizonte', () => {
    const f = forecast(70);
    expect(f[2].high - f[2].low).toBeGreaterThan(f[0].high - f[0].low);
  });
});

describe('ranking de creadores', () => {
  test('ordena por señales ponderadas, no por seguidores', () => {
    const list = [
      { name: 'grande', followers: 5_000_000, signals: { topicalRelevance: 0.2, interactionQuality: 0.3, detectedIntent: 0.1, consistency: 0.4 } },
      { name: 'nicho', followers: 8_000, signals: { topicalRelevance: 0.9, interactionQuality: 0.8, detectedIntent: 0.8, consistency: 0.7 } },
    ];
    expect(rankCreators(list)[0].name).toBe('nicho');
    expect(creatorScore({ topicalRelevance: 1, interactionQuality: 1, detectedIntent: 1, consistency: 1 })).toBe(100);
  });
});

describe('métricas de aprendizaje', () => {
  test('precision/recall/F1', () => {
    const r = prf([true, true, false, false], [true, false, true, false]);
    expect(r.precision).toBe(0.5);
    expect(r.recall).toBe(0.5);
    expect(r.f1).toBe(0.5);
  });
  test('Brier, ECE, AP, MAE y RMSE', () => {
    expect(brier([1, 0], [true, false])).toBe(0);
    expect(ece([0.9, 0.9], [true, true], 5)).toBeCloseTo(0.1);
    expect(averagePrecision([0.9, 0.1], [true, false])).toBe(1);
    expect(mae([1, 3], [2, 2])).toBe(1);
    expect(rmse([0, 4], [0, 0])).toBeCloseTo(Math.sqrt(8));
  });
});
