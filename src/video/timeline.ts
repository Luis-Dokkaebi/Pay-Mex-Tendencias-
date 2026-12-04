// Línea de tiempo del video "Los 33 agentes de Pay Mex".
// La duración de cada escena se deriva de la longitud de su voz en off, para que
// el subtítulo y la locución quepan sin cortes. Todo es puro y determinista.

export const FPS = 30;
/** Caracteres por segundo de una locución en español a ritmo conversacional. */
export const VO_CHARS_PER_SEC = 15;
/** Respiro al inicio y final de cada escena (segundos). */
export const SCENE_PADDING_SEC = 1.6;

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
    vo: 'Te la voy a decir sin rodeos. Cuando un producto se hace viral, miles preguntan lo mismo: ¿cuánto cuesta y dónde lo compro? Si tú lo quieres vender, te topas con pared: traerlo de China sin que te vean la cara ni te ahogue el papeleo. Para eso está el cerebro de Pay Mex.',
  },
  {
    id: 'deteccion',
    title: 'Los sabuesos digitales',
    layers: 'Capas A y B · AG-01 a AG-14',
    vo: 'Son 33 agentes en seis capas. Las capas A y B son los sabuesos: leen redes y marketplaces por APIs autorizadas. No les importan los seguidores; buscan intención de compra real, como «¿dónde lo compro?» o «pasen el link». Con eso, cada producto recibe un Opportunity Score que te explica el porqué.',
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
    vo: 'Y lo que a todos nos da miedo: la aduana. El AG-25 te desglosa IGI, DTA, IVA, flete y despacho antes de que compres, con los supuestos a la vista. Tu agente aduanal confirma la fracción, y cada etapa del envío queda con evidencia y responsable. Sin sorpresas escondidas.',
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

export function voSeconds(text: string): number {
  return text.length / VO_CHARS_PER_SEC;
}

export function buildScenes(seeds: readonly SceneSeed[] = SCENE_SEEDS): Scene[] {
  return seeds.reduce<Scene[]>((acc, seed) => {
    const start = acc.length ? acc[acc.length - 1].end : 0;
    const end = round2(start + voSeconds(seed.vo) + SCENE_PADDING_SEC * 2);
    return [...acc, { ...seed, start, end }];
  }, []);
}

export const SCENES: readonly Scene[] = buildScenes();
export const DURATION_SEC = SCENES[SCENES.length - 1].end;
export const TOTAL_FRAMES = Math.ceil(DURATION_SEC * FPS);

export function sceneAt(sec: number): Scene {
  return SCENES.find((s) => sec >= s.start && sec < s.end) ?? SCENES[SCENES.length - 1];
}

/** Divide la voz en off en frases y reparte el tiempo útil de la escena por longitud. */
export function sceneCaptions(scene: Scene): Caption[] {
  const sentences = scene.vo.match(/[^.?!]+[.?!]+»?/g)?.map((x) => x.trim()) ?? [scene.vo];
  const total = sentences.reduce((n, x) => n + x.length, 0);
  const from = scene.start + SCENE_PADDING_SEC;
  const span = scene.end - scene.start - SCENE_PADDING_SEC * 2;
  return sentences.reduce<Caption[]>((acc, text) => {
    const start = acc.length ? acc[acc.length - 1].end : from;
    return [...acc, { text, start: round2(start), end: round2(start + (text.length / total) * span) }];
  }, []);
}

export const CAPTIONS: readonly Caption[] = SCENES.flatMap(sceneCaptions);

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
