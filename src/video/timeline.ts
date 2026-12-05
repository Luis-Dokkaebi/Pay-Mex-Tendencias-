// Línea de tiempo del video "Los 33 agentes de Pay Mex".
// La duración de cada escena se deriva de su voz en off: de la duración real de la
// locución TTS (voTimings.ts) si existe, o de su longitud en caracteres si no.
// Así el subtítulo y la locución caben sin cortes. Todo es puro y determinista.
import { VO_TIMINGS } from './voTimings';

export const FPS = 30;
/** Caracteres por segundo de una locución en español a ritmo conversacional. */
export const VO_CHARS_PER_SEC = 15;
/** Respiro al inicio y final de cada escena (segundos). */
export const SCENE_PADDING_SEC = 1.0;

/** Duración medida de cada frase de la locución, por escena (lo genera scripts/voiceover.py). */
export interface VoTimings {
  voice: string;
  /** Silencio entre frases de una misma escena (segundos). */
  sentenceGapSec: number;
  scenes: Partial<Record<SceneId, readonly number[]>>;
}

export type SceneId = 'gancho' | 'deteccion' | 'proveedores' | 'aduana' | 'aprendizaje' | 'cierre';

export interface SceneSeed {
  id: SceneId;
  title: string;
  layers: string;
  vo: string;
}

export interface Scene extends SceneSeed {
  start: number;
  end: number;
}

export interface Caption {
  text: string;
  start: number;
  end: number;
}

export const SCENE_SEEDS: readonly SceneSeed[] = [
  {
    id: 'gancho',
    title: 'La neta de hacer negocio hoy',
    layers: 'Núcleo AG-00',
    vo: 'Te voy a decir la neta. Cuando un producto se hace viral, miles preguntan lo mismo: ¿cuánto cuesta y dónde lo compro? Si tú lo quieres vender, te topas con pared: traerlo de China sin que te vean la cara ni te ahogue el papeleo. Para eso está el cerebro de Pay Mex.',
  },
  {
    id: 'deteccion',
    title: 'Los sabuesos digitales',
    layers: 'Capas A y B · AG-01 a AG-14',
    vo: 'Son 33 agentes en seis capas. Las capas A y B son los sabuesos: leen redes y marketplaces por APIs autorizadas. No les importan los seguidores; buscan intención de compra real, como cuando alguien pregunta dónde lo compra o pide el link. Con eso, cada producto recibe un Opportunity Score que te explica el porqué.',
  },
  {
    id: 'proveedores',
    title: 'Directo a la fábrica',
    layers: 'Capas C y D · AG-15 a AG-25',
    vo: 'Luego entran los agentes de proveedores. Buscan fábricas en China, Hong Kong, Vietnam, India y Bangladesh, revisan su evidencia y las comparan por costo total puesto en México, no por el precio más bajo. Ellos preparan la cotización; tú la apruebas antes de que salga.',
  },
  {
    id: 'aduana',
    title: 'El escudo contra la burocracia',
    layers: 'AG-25 · Capa E · AG-31',
    vo: 'Y lo que a todos nos da miedo: la aduana. El AG-25 te desglosa IGI, DTA, IVA, flete y despacho antes de que compres, con los supuestos a la vista. Tu agente aduanal confirma la fracción, y cada etapa del envío queda con evidencia y con un responsable. Sin sorpresas escondidas.',
  },
  {
    id: 'aprendizaje',
    title: 'Un cerebro que aprende',
    layers: 'Capa F · AG-32',
    vo: '¿Por qué autoevolutivo? Porque el AG-32 compara cada predicción con lo que de verdad pasó. Si el mercado cambia, entrena un modelo candidato aparte y lo prueba con datos que nunca vio. Una persona lo aprueba, y si algo falla, regresa a la versión anterior con un clic.',
  },
  {
    id: 'cierre',
    title: 'Tú decides',
    layers: 'Pay Mex',
    vo: 'Así de simple. La demanda ya está en la calle. Los agentes hacen la chamba pesada; tú decides. Pay Mex: el mundo conectado en tus manos.',
  },
];

/** Divide una voz en off en frases (cada frase es un subtítulo y un clip de audio). */
export function splitSentences(vo: string): string[] {
  return vo.match(/[^.?!]+[.?!]+»?/g)?.map((x) => x.trim()) ?? [vo];
}

/**
 * Reemplazos solo para el TTS: el subtítulo conserva el texto original.
 * Corrigen siglas y anglicismos que el fonetizador en español lee mal.
 */
const TTS_REPLACEMENTS: readonly [RegExp, string][] = [
  [/\bAG-(\d+)/g, 'a ge $1'],
  [/\bPay Mex\b/g, 'Pey Mex'],
  [/\bOpportunity Score\b/g, 'Oportúniti Escór'],
  [/\bcapas A y B\b/g, 'capas: A, y B,'],
  [/[«»]/g, ''],
];

export function ttsText(sentence: string): string {
  return TTS_REPLACEMENTS.reduce((s, [re, to]) => s.replace(re, to), sentence);
}

export function voSeconds(text: string): number {
  return text.length / VO_CHARS_PER_SEC;
}

/** Duraciones medidas de las frases de una escena, solo si cuadran con su texto actual. */
function measured(seed: SceneSeed, timings: VoTimings | null): readonly number[] | null {
  const d = timings?.scenes[seed.id];
  return d && d.length === splitSentences(seed.vo).length ? d : null;
}

function speechSeconds(seed: SceneSeed, timings: VoTimings | null): number {
  const d = measured(seed, timings);
  if (!d || !timings) return voSeconds(seed.vo);
  return d.reduce((n, x) => n + x, 0) + timings.sentenceGapSec * (d.length - 1);
}

export function buildScenes(seeds: readonly SceneSeed[] = SCENE_SEEDS, timings: VoTimings | null = VO_TIMINGS): Scene[] {
  return seeds.reduce<Scene[]>((acc, seed) => {
    const start = acc.length ? acc[acc.length - 1].end : 0;
    const end = round2(start + speechSeconds(seed, timings) + SCENE_PADDING_SEC * 2);
    return [...acc, { ...seed, start, end }];
  }, []);
}

export const SCENES: readonly Scene[] = buildScenes();
export const DURATION_SEC = SCENES[SCENES.length - 1].end;
export const TOTAL_FRAMES = Math.ceil(DURATION_SEC * FPS);

export function sceneAt(sec: number): Scene {
  return SCENES.find((s) => sec >= s.start && sec < s.end) ?? SCENES[SCENES.length - 1];
}

/**
 * Subtítulos de una escena, uno por frase. Con duraciones medidas, cada subtítulo
 * empieza justo cuando empieza su clip de audio; sin ellas, el tiempo útil de la
 * escena se reparte por longitud. El start de cada subtítulo es también el punto
 * donde scripts/voiceover.py coloca el clip al mezclar.
 */
export function sceneCaptions(scene: Scene, timings: VoTimings | null = VO_TIMINGS): Caption[] {
  const sentences = splitSentences(scene.vo);
  const from = scene.start + SCENE_PADDING_SEC;
  const d = measured(scene, timings);
  if (d && timings) {
    const starts = d.reduce<number[]>((acc, _x, i) => [...acc, i === 0 ? from : acc[i - 1] + d[i - 1] + timings.sentenceGapSec], []);
    return sentences.map((text, i) => ({ text, start: round2(starts[i]), end: round2(i < d.length - 1 ? starts[i + 1] : starts[i] + d[i]) }));
  }
  const total = sentences.reduce((n, x) => n + x.length, 0);
  const span = scene.end - scene.start - SCENE_PADDING_SEC * 2;
  return sentences.reduce<Caption[]>((acc, text) => {
    const start = acc.length ? acc[acc.length - 1].end : from;
    return [...acc, { text, start: round2(start), end: round2(start + (text.length / total) * span) }];
  }, []);
}

export const CAPTIONS: readonly Caption[] = SCENES.flatMap((s) => sceneCaptions(s));

/** Plan de locución: texto para el TTS y segundo exacto donde va cada clip. */
export function voPlan(): { scene: SceneId; index: number; text: string; tts: string; start: number }[] {
  return SCENES.flatMap((s) => sceneCaptions(s).map((c, index) => ({ scene: s.id, index, text: c.text, tts: ttsText(c.text), start: c.start })));
}

export function captionAt(sec: number): string {
  return CAPTIONS.find((c) => sec >= c.start && sec < c.end)?.text ?? '';
}

export function toSrt(captions: readonly Caption[] = CAPTIONS): string {
  return captions.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join('\n');
}

function srtTime(sec: number): string {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
