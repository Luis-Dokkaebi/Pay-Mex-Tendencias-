// Selectores que unen las señales sociales, proveedores y logística en el
// Pay Mex Radar (Mejora 2) y las fichas de influencer (Mejora 1).
import { CREATORS, DEMO_AS_OF, PRODUCTS, type Creator, type Product } from './demo';
import { mentionSeries, POSTS, PRODUCT_CATALOG, type SocialPost } from './social';
import { creatorScore } from '../domain/influencers';
import { opportunityScore, type OpportunityInputs, type OpportunityResult, type Penalties, type Weights, DEFAULT_WEIGHTS } from '../domain/opportunity';
import { classifyComment, detectSponsorship, engagementBreakdown, evidenceQuality, resolveProduct, summarizeComments, type Resolution } from '../domain/social';
import { compareSuppliers } from '../domain/suppliers';
import { EVIDENCE_LABELS, type DeliveryEvidence } from '../domain/delivery';

export interface ResolvedPost {
  post: SocialPost;
  resolution: Resolution | null;
}

export const RESOLVED_POSTS: readonly ResolvedPost[] = POSTS.map((post) => ({ post, resolution: resolveProduct(post.caption, PRODUCT_CATALOG) }));

export const postsFor = (productId: string): SocialPost[] => RESOLVED_POSTS.filter((r) => r.resolution?.productId === productId).map((r) => r.post);
export const creatorsFor = (productId: string): Creator[] => CREATORS.filter((c) => c.productId === productId);

/** Riesgo regulatorio/calidad por producto (supuestos visibles, demo). */
const PRODUCT_RISKS: Record<string, { regulation: number; quality: number; note: string }> = {
  p1: { regulation: 0.3, quality: 0.35, note: 'Batería de litio: documentación de transporte; NOM eléctrica por confirmar' },
  p2: { regulation: 0.2, quality: 0.3, note: 'Fragilidad en envío; batería recargable' },
  p3: { regulation: 0.05, quality: 0.2, note: 'Bajo riesgo regulatorio' },
  p4: { regulation: 0.15, quality: 0.25, note: 'Contacto con alimentos; riesgo de diseño similar a marca' },
  p5: { regulation: 0.7, quality: 0.45, note: 'Aparato eléctrico de calor: NOM de seguridad eléctrica aplicable' },
  p6: { regulation: 0.3, quality: 0.5, note: 'Especificaciones infladas frecuentes; NOM eléctrica' },
  p7: { regulation: 0.3, quality: 0.15, note: 'Etiquetado textil obligatorio' },
};

export const riskNote = (id: string): string => PRODUCT_RISKS[id]?.note ?? 'Sin evaluación';

const evidenceShare = (e: DeliveryEvidence): number => (Object.keys(EVIDENCE_LABELS) as (keyof DeliveryEvidence)[]).filter((k) => e[k]).length / 6;

export function intentFor(p: Product): { share: number; source: 'comentarios analizados' | 'señal agregada demo'; n: number } {
  const comments = postsFor(p.id).flatMap((x) => x.comments);
  if (comments.length >= 5) return { share: summarizeComments(comments).highIntentShare, source: 'comentarios analizados', n: comments.length };
  return { share: p.signals.purchaseIntentShare, source: 'señal agregada demo', n: 0 };
}

export function opportunityInputs(p: Product): { inputs: OpportunityInputs; penalties: Penalties } {
  const creators = creatorsFor(p.id);
  const quality = creators.length ? creators.reduce((a, c) => a + creatorScore(c.signals), 0) / creators.length / 100 : 0.4;
  const rows = compareSuppliers(p.suppliers, { qty: p.orderQty, asOf: DEMO_AS_OF });
  const verified = p.suppliers.map((s) => (s.verification === 'verificado con documentos' ? 1 : s.verification === 'verificación parcial' ? 0.5 : 0));
  const supplierViability = 0.6 * Math.max(...verified, 0) + 0.4 * evidenceShare(p.deliveryEvidence);
  const risk = PRODUCT_RISKS[p.id] ?? { regulation: 0.3, quality: 0.3 };
  return {
    inputs: {
      purchaseIntentShare: intentFor(p).share,
      mentionGrowthPct: p.signals.mentionGrowthPct,
      marginPct: p.signals.marginPct,
      searchGrowthPct: p.signals.searchGrowthPct,
      marketplaceMomentum: p.signals.marketplaceMomentum,
      creatorQuality: quality,
      creatorDiversity: p.signals.creatorDiversity,
      persistenceWeeks: p.signals.persistenceWeeks,
      supplierViability,
    },
    penalties: {
      saturation: p.signals.saturation,
      supplierRisk: rows[0]?.riskScore ?? 1,
      regulation: risk.regulation,
      quality: risk.quality,
      logistics: 1 - evidenceShare(p.deliveryEvidence),
    },
  };
}

export function opportunityFor(p: Product, weights: Weights = DEFAULT_WEIGHTS): OpportunityResult {
  const { inputs, penalties } = opportunityInputs(p);
  return opportunityScore(inputs, penalties, weights);
}

export const radarRanking = (weights: Weights = DEFAULT_WEIGHTS): { p: Product; o: OpportunityResult; series: number[] }[] =>
  PRODUCTS.map((p) => ({ p, o: opportunityFor(p, weights), series: mentionSeries(p.id) })).sort((a, b) => b.o.score - a.o.score);

// ---------- ficha de influencer ----------

const INTENT_RANK = { alta: 0, media: 1, ninguna: 2 } as const;

export interface InfluencerProfile {
  creator: Creator;
  score: number;
  posts: {
    post: SocialPost;
    product: Resolution | null;
    sponsorship: ReturnType<typeof detectSponsorship>;
    breakdown: ReturnType<typeof engagementBreakdown>;
    evidence: ReturnType<typeof evidenceQuality>;
  }[];
  comments: { text: string; analysis: ReturnType<typeof classifyComment> }[];
  highIntentShare: number;
  limitations: string[];
  queriedAt: string;
}

export function influencerProfile(handle: string): InfluencerProfile | null {
  const creator = CREATORS.find((c) => c.handle === handle);
  if (!creator) return null;
  const own = RESOLVED_POSTS.filter((r) => r.post.creator === handle);
  const comments = own.flatMap((r) => r.post.comments.map((text) => ({ text, analysis: classifyComment(text) })));
  return {
    creator,
    score: creatorScore(creator.signals),
    posts: own.map(({ post, resolution }) => {
      const intentN = post.comments.filter((t) => classifyComment(t).intent === 'alta').length;
      const sampleRate = post.comments.length ? intentN / post.comments.length : null;
      return {
        post,
        product: resolution,
        sponsorship: detectSponsorship(post.caption, post.paidLabel),
        breakdown: engagementBreakdown(post.metrics, sampleRate === null || post.metrics.comments === null ? null : Math.round(sampleRate * post.metrics.comments)),
        evidence: evidenceQuality({ postId: post.id, url: post.url, date: post.date, metricsSource: 'demo' }),
      };
    }),
    comments: [...comments].sort((a, b) => INTENT_RANK[a.analysis.intent] - INTENT_RANK[b.analysis.intent]),
    highIntentShare: comments.length ? comments.filter((c) => c.analysis.intent === 'alta').length / comments.length : 0,
    limitations: [
      'Perfil y publicaciones FICTICIOS (demo): no hay conector a la plataforma.',
      'Intención estimada sobre una muestra de comentarios, extrapolada al total.',
      'No se atribuyen ventas a este creador: no hay datos de conversión vinculados.',
      creator.limitations,
    ],
    queriedAt: DEMO_AS_OF,
  };
}
