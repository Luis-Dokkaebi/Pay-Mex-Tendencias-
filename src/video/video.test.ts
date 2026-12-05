import { describe, expect, it } from 'vitest';
import { AGENTS } from '../data/agents';
import { PRODUCTS } from '../data/demo';
import { opportunityFor } from '../data/radar';
import { computeLandedCost, DEFAULT_ASSUMPTIONS, type Incoterm } from '../domain/landedCost';
import { clamp, easeInOut, tween } from './anim';
import { buildFacts, groupCustoms, HERO_PRODUCT_ID, pickComments } from './facts';
import { buildScenes, CAPTIONS, captionAt, DURATION_SEC, FPS, SCENE_PADDING_SEC, SCENE_SEEDS, SCENES, sceneAt, sceneCaptions, splitSentences, toSrt, TOTAL_FRAMES, ttsText, voPlan, voSeconds, type VoTimings } from './timeline';
import { VO_TIMINGS } from './voTimings';

describe('timeline del video', () => {
  it('dura entre 90 y 120 segundos, como pide el brief', () => {
    expect(DURATION_SEC).toBeGreaterThanOrEqual(90);
    expect(DURATION_SEC).toBeLessThanOrEqual(120);
    expect(TOTAL_FRAMES).toBe(Math.ceil(DURATION_SEC * FPS));
  });

  it('las escenas son contiguas y empiezan en cero', () => {
    expect(SCENES[0].start).toBe(0);
    SCENES.slice(1).forEach((s, i) => expect(s.start).toBe(SCENES[i].end));
    SCENES.forEach((s) => expect(s.end).toBeGreaterThan(s.start));
  });

  it('sceneAt devuelve la escena correcta y la última al pasarse del final', () => {
    expect(sceneAt(0).id).toBe('gancho');
    expect(sceneAt(SCENES[2].start + 0.01).id).toBe(SCENES[2].id);
    expect(sceneAt(DURATION_SEC + 10).id).toBe('cierre');
  });

  it('cada escena tiene subtítulos dentro de su ventana y cubren toda la voz en off', () => {
    SCENES.forEach((s) => {
      const caps = sceneCaptions(s);
      expect(caps.length).toBeGreaterThan(0);
      expect(caps[0].start).toBeGreaterThanOrEqual(s.start);
      expect(caps[caps.length - 1].end).toBeLessThanOrEqual(s.end + 0.01);
      expect(caps.map((c) => c.text).join(' ').replace(/\s+/g, ' ')).toBe(s.vo.replace(/\s+/g, ' '));
    });
  });

  it('captionAt devuelve texto durante la voz y vacío en el respiro inicial', () => {
    expect(captionAt(0.1)).toBe('');
    expect(captionAt(CAPTIONS[0].start + 0.1)).toBe(CAPTIONS[0].text);
  });

  it('exporta SRT con numeración y tiempos válidos', () => {
    const srt = toSrt();
    const blocks = srt.trim().split('\n\n');
    expect(blocks).toHaveLength(CAPTIONS.length);
    expect(blocks[0].split('\n')[0]).toBe('1');
    expect(blocks[0].split('\n')[1]).toMatch(/^\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}$/);
    expect(toSrt([{ text: 'x', start: 61.5, end: 3725.25 }])).toBe('1\n00:01:01,500 --> 01:02:05,250\nx\n');
  });
});

describe('cifras del video (salen de los módulos de dominio)', () => {
  const facts = buildFacts();
  const product = PRODUCTS.find((p) => p.id === HERO_PRODUCT_ID)!;

  it('usa los 33 agentes reales', () => {
    expect(facts.agentCount).toBe(AGENTS.length);
    expect(facts.agentCount).toBe(33);
    expect(facts.layerCounts.reduce((n, l) => n + l.count, 0)).toBe(33);
  });

  it('el score coincide con opportunityFor', () => {
    expect(facts.hero.score).toBe(opportunityFor(product).score);
  });

  it('el costo puesto coincide con computeLandedCost', () => {
    const lc = computeLandedCost({ ...DEFAULT_ASSUMPTIONS, unitPriceUsd: facts.hero.unitPriceUsd, qty: facts.hero.qty, incoterm: facts.hero.incoterm as Incoterm });
    expect(facts.hero.landedPerUnitMxn).toBe(lc.perUnitMxn);
    expect(facts.hero.landedTotalMxn).toBe(lc.totalMxn);
  });

  it('los grupos aduanales suman el total puesto en México', () => {
    const sum = facts.customs.reduce((n, g) => n + g.mxn, 0);
    expect(sum).toBeCloseTo(facts.hero.landedTotalMxn, 0);
    expect(facts.customs.every((g) => g.mxn > 0)).toBe(true);
  });

  it('los pesos del Opportunity Score suman 100', () => {
    expect(facts.weights.reduce((n, w) => n + w.weight, 0)).toBeCloseTo(100, 6);
  });

  it('el backtest muestra al candidato mejor que el vigente', () => {
    expect(facts.backtest.challengerBrier).toBeLessThan(facts.backtest.championBrier);
    expect(facts.backtest.passed).toBe(true);
  });
});

describe('helpers', () => {
  it('groupCustoms omite grupos en cero', () => {
    expect(groupCustoms([{ key: 'merch', label: 'm', mxn: 10 } as never])).toEqual([{ label: 'Valor de la mercancía', mxn: 10 }]);
  });

  it('pickComments pone primero la intención de compra', () => {
    const list = [
      { text: 'qué bonito', analysis: { kind: 'elogio' } },
      { text: 'llegó roto', analysis: { kind: 'queja' } },
      { text: 'pasen el link', analysis: { kind: 'intención de compra' } },
      { text: 'dónde lo compro', analysis: { kind: 'intención de compra' } },
      { text: 'otro link', analysis: { kind: 'intención de compra' } },
    ];
    const out = pickComments(list);
    expect(out.slice(0, 2).map((c) => c.kind)).toEqual(['intención de compra', 'intención de compra']);
    expect(out).toHaveLength(4);
    expect(out[out.length - 1].kind).toBe('elogio');
  });

  it('tween y clamp respetan los límites', () => {
    expect(clamp(2)).toBe(1);
    expect(tween(0, 1, 2)).toBe(0);
    expect(tween(5, 1, 2, 10, 20)).toBe(20);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
  });
});

describe('locución TTS', () => {
  const seed = SCENE_SEEDS[0];
  const n = splitSentences(seed.vo).length;
  const timings: VoTimings = { voice: 'test', sentenceGapSec: 0.5, scenes: { [seed.id]: Array.from({ length: n }, () => 2) } };

  it('ttsText corrige siglas y marca solo para la voz', () => {
    expect(ttsText('El AG-25 y el AG-32 de Pay Mex.')).toBe('El a ge 25 y el a ge 32 de Pey Mex.');
    expect(ttsText('un Opportunity Score')).toBe('un Oportúniti Escór');
    expect(ttsText('como «pasen el link».')).toBe('como pasen el link.');
  });

  it('con duraciones medidas, la escena dura voz + silencios + respiros', () => {
    const [scene] = buildScenes([seed], timings);
    expect(scene.end).toBeCloseTo(n * 2 + 0.5 * (n - 1) + SCENE_PADDING_SEC * 2, 2);
  });

  it('cada subtítulo empieza donde empieza su clip de audio', () => {
    const [scene] = buildScenes([seed], timings);
    const caps = sceneCaptions(scene, timings);
    caps.forEach((c, i) => expect(c.start).toBeCloseTo(SCENE_PADDING_SEC + i * 2.5, 2));
    expect(caps[caps.length - 1].end).toBeCloseTo(caps[caps.length - 1].start + 2, 2);
  });

  it('ignora duraciones que ya no cuadran con el guion y usa caracteres por segundo', () => {
    const stale: VoTimings = { ...timings, scenes: { [seed.id]: [2] } };
    const [scene] = buildScenes([seed], stale);
    expect(scene.end).toBeCloseTo(voSeconds(seed.vo) + SCENE_PADDING_SEC * 2, 2);
  });

  it('las duraciones guardadas cuadran con el guion actual', () => {
    if (!VO_TIMINGS) return;
    SCENE_SEEDS.forEach((s) => expect(VO_TIMINGS?.scenes[s.id]).toHaveLength(splitSentences(s.vo).length));
  });

  it('el plan de locución coincide con los subtítulos', () => {
    const plan = voPlan();
    expect(plan.map((p) => p.start)).toEqual(CAPTIONS.map((c) => c.start));
    expect(plan.every((p) => p.tts.length > 0)).toBe(true);
  });
});
