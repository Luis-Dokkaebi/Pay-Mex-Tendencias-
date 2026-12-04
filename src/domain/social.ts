// Mejora 1 — Inteligencia de redes e influencers.
// Clasificador de comentarios por INTENCIÓN (no solo sentimiento), resolución de
// entidades de producto, detección de patrocinio y métricas separadas.
// Reglas léxicas en español de México: explicables y auditables. Un modelo
// Transformer requiere un corpus etiquetado real (pendiente).

export type CommentKind = 'intención de compra' | 'pregunta de compra' | 'objeción' | 'queja' | 'elogio' | 'pregunta' | 'otro';
export type IntentLevel = 'alta' | 'media' | 'ninguna';
export type Sentiment = 'positivo' | 'negativo' | 'neutral';

export interface CommentAnalysis {
  kind: CommentKind;
  intent: IntentLevel;
  sentiment: Sentiment;
  hasObjection: boolean;
  matched: string[];
}

/** Minúsculas, sin acentos ni signos, espacios simples. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ#?\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const HIGH_INTENT = ['lo quiero', 'la quiero', 'quiero uno', 'quiero una', 'me lo llevo', 'donde lo compro', 'donde la compro', 'donde lo consigo', 'donde se compra', 'pasen el link', 'pasa el link', 'link porfa', 'link', 'ya lo pedi', 'lo voy a comprar', 'lo necesito', 'necesito uno', 'necesito una', 'me urge', 'apartame'];
const PURCHASE_QUESTION = ['cuanto cuesta', 'cuanto sale', 'que precio', 'precio', 'envian a', 'hacen envios', 'llega a', 'tienen en', 'venden en', 'hay en mexico'];
const OBJECTION = ['muy caro', 'caro', 'no sirve', 'se rompe', 'dura poco', 'no funciona', 'mala calidad', 'pirata', 'imitacion', 'no es original', 'peligroso', 'se calienta', 'quema', 'no confio', 'la bateria', 'cuanto dura'];
const COMPLAINT = ['no llego', 'nunca llego', 'llego roto', 'llego rota', 'me estafaron', 'estafa', 'fraude', 'pedi devolucion', 'no me respondieron'];
const PRAISE = ['me encanta', 'increible', 'genial', 'que bonito', 'hermoso', 'lo amo', 'buenisimo', 'padrisimo', 'chido', 'esta padre', 'funciona perfecto'];

const hits = (text: string, list: readonly string[]): string[] => list.filter((p) => new RegExp(`(^|\\s)${p}(\\s|$|\\?)`).test(text));

export function classifyComment(raw: string): CommentAnalysis {
  const t = normalize(raw);
  const high = hits(t, HIGH_INTENT);
  const pq = hits(t, PURCHASE_QUESTION);
  const obj = hits(t, OBJECTION);
  const comp = hits(t, COMPLAINT);
  const praise = hits(t, PRAISE);
  const isQuestion = raw.includes('?') || /^(como|que|cual|cuando|sirve|funciona|es) /.test(t);
  const intent: IntentLevel = high.length ? 'alta' : pq.length ? 'media' : 'ninguna';
  const kind: CommentKind = comp.length
    ? 'queja'
    : high.length
      ? 'intención de compra'
      : pq.length
        ? 'pregunta de compra'
        : obj.length
          ? 'objeción'
          : praise.length
            ? 'elogio'
            : isQuestion
              ? 'pregunta'
              : 'otro';
  const pos = praise.length + high.length;
  const neg = obj.length + comp.length;
  const sentiment: Sentiment = pos > neg ? 'positivo' : neg > pos ? 'negativo' : 'neutral';
  return { kind, intent, sentiment, hasObjection: obj.length > 0, matched: [...comp, ...high, ...pq, ...obj, ...praise] };
}

export interface CommentSummary {
  total: number;
  byKind: Record<CommentKind, number>;
  highIntentShare: number;
  anyIntentShare: number;
  positiveShare: number;
  objections: number;
}

export function summarizeComments(comments: readonly string[]): CommentSummary {
  const kinds: CommentKind[] = ['intención de compra', 'pregunta de compra', 'objeción', 'queja', 'elogio', 'pregunta', 'otro'];
  const byKind = Object.fromEntries(kinds.map((k) => [k, 0])) as Record<CommentKind, number>;
  const analyses = comments.map(classifyComment);
  analyses.forEach((a) => {
    byKind[a.kind] += 1;
  });
  const n = comments.length || 1;
  return {
    total: comments.length,
    byKind,
    highIntentShare: analyses.filter((a) => a.intent === 'alta').length / n,
    anyIntentShare: analyses.filter((a) => a.intent !== 'ninguna').length / n,
    positiveShare: analyses.filter((a) => a.sentiment === 'positivo').length / n,
    objections: analyses.filter((a) => a.hasObjection).length,
  };
}

// ---------- resolución de entidades ----------

export interface CatalogEntry {
  id: string;
  name: string;
  aliases: readonly string[];
}

export interface Resolution {
  productId: string;
  confidence: number;
  method: 'alias' | 'similitud';
  matchedText: string;
}

const STOP = new Set(['de', 'la', 'el', 'con', 'para', 'y', 'en', 'un', 'una', 'los', 'las', 'mi', 'tu', 'este', 'esta', 'que', 'lo', 'me', 'se', 'es', 'por']);
const tokens = (t: string): string[] => normalize(t).split(' ').filter((w) => w.length > 2 && !STOP.has(w));

/** Resuelve nombres, variantes y marcas a un producto del catálogo. Devuelve null si la confianza es baja. */
export function resolveProduct(mention: string, catalog: readonly CatalogEntry[], minConfidence = 0.45): Resolution | null {
  const t = normalize(mention);
  for (const entry of catalog) {
    const alias = entry.aliases.find((a) => t.includes(normalize(a)));
    if (alias) return { productId: entry.id, confidence: 0.95, method: 'alias', matchedText: alias };
  }
  const mt = new Set(tokens(mention));
  const scored = catalog
    .map((entry) => {
      const et = new Set(tokens(entry.name));
      const inter = [...et].filter((w) => mt.has(w)).length;
      const coverage = et.size ? inter / et.size : 0;
      return { entry, confidence: Math.round(coverage * 0.8 * 100) / 100 };
    })
    .sort((a, b) => b.confidence - a.confidence);
  const best = scored[0];
  if (!best || best.confidence < minConfidence) return null;
  return { productId: best.entry.id, confidence: best.confidence, method: 'similitud', matchedText: best.entry.name };
}

// ---------- métricas separadas ----------

export interface PostMetrics {
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
}

export interface EngagementBreakdown {
  likeRate: number | null;
  commentRate: number | null;
  shareRate: number | null;
  intentCommentRate: number | null;
  note: string;
}

const rate = (num: number | null, den: number | null): number | null => (num === null || den === null || den <= 0 ? null : num / den);

/** Likes, vistas, comentarios e intención se reportan por separado: nunca se suman en un solo número. */
export function engagementBreakdown(m: PostMetrics, intentComments: number | null): EngagementBreakdown {
  return {
    likeRate: rate(m.likes, m.views),
    commentRate: rate(m.comments, m.views),
    shareRate: rate(m.shares, m.views),
    intentCommentRate: rate(intentComments, m.comments),
    note: 'Métricas separadas. Una vista o un like no es intención de compra.',
  };
}

// ---------- patrocinio ----------

export type SponsorshipStatus = 'patrocinado (declarado por la plataforma)' | 'patrocinado (declarado en el texto)' | 'orgánico (según la plataforma)' | 'no determinable';

const SPONSOR_TAGS = ['#ad', '#publi', '#publicidad', '#patrocinado', '#colaboracionpagada', '#sponsored', '#anuncio'];

export function detectSponsorship(caption: string, platformPaidLabel: boolean | null): SponsorshipStatus {
  if (platformPaidLabel === true) return 'patrocinado (declarado por la plataforma)';
  const t = normalize(caption);
  if (SPONSOR_TAGS.some((tag) => t.split(' ').includes(tag))) return 'patrocinado (declarado en el texto)';
  if (platformPaidLabel === false) return 'orgánico (según la plataforma)';
  return 'no determinable';
}

// ---------- series de menciones ----------

export interface MentionGrowth {
  dailyChangePct: number | null;
  weeklyChangePct: number | null;
  last7: number;
  prev7: number;
}

export function mentionGrowth(series: readonly number[]): MentionGrowth {
  const n = series.length;
  const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
  const last7 = sum(series.slice(Math.max(0, n - 7)));
  const prev7 = sum(series.slice(Math.max(0, n - 14), Math.max(0, n - 7)));
  const pct = (a: number, b: number): number | null => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);
  return {
    dailyChangePct: n >= 2 ? pct(series[n - 1], series[n - 2]) : null,
    weeklyChangePct: n >= 14 ? pct(last7, prev7) : null,
    last7,
    prev7,
  };
}

export interface Anomaly {
  index: number;
  value: number;
  robustZ: number;
}

const median = (a: readonly number[]): number => {
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Picos atípicos (z robusto con mediana/MAD sobre ventana previa). Posible señal artificial o evento puntual. */
export function detectAnomalies(series: readonly number[], window = 10, threshold = 3.5): Anomaly[] {
  const out: Anomaly[] = [];
  for (let i = window; i < series.length; i += 1) {
    const w = series.slice(i - window, i);
    const med = median(w);
    const mad = median(w.map((x) => Math.abs(x - med))) || 1;
    const z = (0.6745 * (series[i] - med)) / mad;
    if (z > threshold) out.push({ index: i, value: series[i], robustZ: Math.round(z * 10) / 10 });
  }
  return out;
}

// ---------- calidad de evidencia ----------

export interface EvidenceInput {
  postId: string | null;
  url: string | null;
  date: string | null;
  metricsSource: 'API oficial' | 'proveedor autorizado' | 'captura manual' | 'demo';
}

export function evidenceQuality(e: EvidenceInput): 'alta' | 'media' | 'baja' {
  if (e.metricsSource === 'demo') return 'baja';
  if (e.postId && e.date && (e.metricsSource === 'API oficial' || e.metricsSource === 'proveedor autorizado')) return 'alta';
  if ((e.postId || e.url) && e.date) return 'media';
  return 'baja';
}
