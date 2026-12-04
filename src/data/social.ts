// DATOS DEMO — publicaciones, comentarios y series de menciones FICTICIAS.
// Ningún contenido procede de una red social real. Los creadores son los perfiles
// @demo_* de demo.ts. Se usan para probar el pipeline de análisis (Mejora 1).
import { seededRng } from '../engine/driver';
import type { CatalogEntry, PostMetrics } from '../domain/social';
import type { Platform } from './demo';

export interface SocialPost {
  id: string;
  platform: Platform;
  creator: string;
  date: string;
  caption: string;
  url: string | null; // null: publicación ficticia, no hay enlace real
  metrics: PostMetrics;
  paidLabel: boolean | null; // etiqueta de "colaboración pagada" de la plataforma, si la API la expone
  comments: string[];
}

export const PRODUCT_CATALOG: readonly CatalogEntry[] = [
  { id: 'p1', name: 'Mini licuadora portátil USB-C', aliases: ['licuadora portatil', 'blender portatil', 'mini licuadora', 'licuadora usb', 'batidora portatil'] },
  { id: 'p2', name: 'Lámpara de luna 3D recargable', aliases: ['lampara de luna', 'moon lamp', 'lampara luna'] },
  { id: 'p3', name: 'Organizador giratorio de cocina', aliases: ['organizador giratorio', 'especiero giratorio', 'lazy susan'] },
  { id: 'p4', name: 'Botella térmica 1 L con popote', aliases: ['botella termica', 'termo con popote', 'vaso termico'] },
  { id: 'p5', name: 'Cepillo alisador eléctrico', aliases: ['cepillo alisador', 'cepillo plancha', 'alisador electrico'] },
  { id: 'p6', name: 'Mini proyector portátil HD', aliases: ['mini proyector', 'proyector portatil'] },
  { id: 'p7', name: 'Bolsa tote de algodón estampada', aliases: ['tote bag', 'bolsa tote', 'bolsa de tela'] },
];

export const POSTS: readonly SocialPost[] = [
  {
    id: 'demo-tt-0001', platform: 'TikTok', creator: '@demo_cocina_rapida', date: '2026-11-30', url: null, paidLabel: false,
    caption: 'Smoothie en 30 segundos con mi blender portátil 🥤 #cocina #recetasfaciles',
    metrics: { views: 412000, likes: 38100, comments: 1240, shares: 5200 },
    comments: ['lo quiero!!', '¿Dónde lo compro en Monterrey?', '¿cuánto cuesta?', '¿cuánto dura la batería?', 'me encanta', 'pasen el link porfa', 'se ve muy caro', 'ya lo pedí 🙌', 'qué bonito color', '¿hacen envíos a Mérida?'],
  },
  {
    id: 'demo-ig-0002', platform: 'Instagram', creator: '@demo_fit_mx', date: '2026-12-01', url: null, paidLabel: true,
    caption: 'Mi rutina post-gym con licuadora portátil. #publi',
    metrics: { views: 95000, likes: 5100, comments: 310, shares: 400 },
    comments: ['¿sirve para proteína en polvo?', 'necesito uno para la oficina', 'la mía se rompe a la semana', 'genial', '¿precio?', 'no confío en esas marcas'],
  },
  {
    id: 'demo-tt-0003', platform: 'TikTok', creator: '@demo_regalos_navidad', date: '2026-12-02', url: null, paidLabel: null,
    caption: '10 regalos de menos de $500: la lámpara de luna es la #1 🌕',
    metrics: { views: 1200000, likes: 133000, comments: 2100, shares: 21000 },
    comments: ['la quiero para mi novia', 'link', 'a mí me llegó rota la otra vez', '¿cuánto sale?', 'hermoso', 'me urge para el intercambio', 'nunca llegó mi pedido de otra tienda'],
  },
  {
    id: 'demo-yt-0004', platform: 'YouTube', creator: '@demo_casa_ordenada', date: '2026-11-26', url: null, paidLabel: false,
    caption: 'Organiza tu cocina: especiero giratorio de 2 niveles',
    metrics: { views: 58000, likes: 3900, comments: 260, shares: null },
    comments: ['¿qué medidas tiene?', 'me lo llevo', 'esta padre', '¿venden en Puebla?', 'funciona perfecto con frascos grandes'],
  },
  {
    id: 'demo-tt-0005', platform: 'TikTok', creator: '@demo_belleza_express', date: '2026-12-01', url: null, paidLabel: null,
    caption: 'Antes y después con cepillo alisador eléctrico #ad',
    metrics: { views: 760000, likes: 69000, comments: 1800, shares: 7400 },
    comments: ['¿funciona con 127 V?', 'lo necesito', 'se calienta mucho?', 'quema el cabello?', '¿cuánto cuesta?', 'increíble resultado', 'link porfa'],
  },
  {
    id: 'demo-yt-0006', platform: 'YouTube', creator: '@demo_tech_barato', date: '2026-11-28', url: null, paidLabel: false,
    caption: 'Reseña honesta: mini proyector "4K" de $1,200',
    metrics: { views: 41000, likes: 2100, comments: 390, shares: null },
    comments: ['no es 4K real', 'mala calidad la imagen', '¿sirve para Netflix?', 'buenísimo para el precio', 'imitación de marca'],
  },
  {
    id: 'demo-fb-0007', platform: 'Facebook', creator: '@demo_mama_practica', date: '2026-11-29', url: null, paidLabel: null,
    caption: 'Les comparto este organizador giratorio que me cambió la alacena',
    metrics: { views: null, likes: 820, comments: 140, shares: 95 },
    comments: ['¿dónde lo consigo?', 'qué bonito', 'yo tengo uno y se rompe la base'],
  },
  {
    id: 'demo-ig-0008', platform: 'Instagram', creator: '@demo_outdoor_mty', date: '2026-11-27', url: null, paidLabel: true,
    caption: 'Equipo para senderismo: termo con popote de acero',
    metrics: { views: 61000, likes: 2800, comments: 120, shares: 150 },
    comments: ['¿es original?', 'la de marca es mejor', 'muy caro', '¿cuánto sale?'],
  },
  {
    id: 'demo-tt-0009', platform: 'TikTok', creator: '@demo_casa_ordenada', date: '2026-12-02', url: null, paidLabel: false,
    caption: 'Mi tote bag con estampado de lotería para el mercado',
    metrics: { views: 88000, likes: 9100, comments: 270, shares: 640 },
    comments: ['la quiero', '¿venden en Guadalajara?', 'esta padre el diseño', '¿cuánto cuesta?', 'me lo llevo'],
  },
  {
    id: 'demo-tt-0010', platform: 'TikTok', creator: '@demo_cocina_rapida', date: '2026-12-03', url: null, paidLabel: false,
    caption: 'Este gadget de cocina me salvó la mañana',
    metrics: { views: 150000, likes: 11000, comments: 380, shares: 900 },
    comments: ['¿cuál es?', 'link', 'me encanta'],
  },
];

const BASES: Record<string, { start: number; growth: number; spikeDay?: number }> = {
  p1: { start: 40, growth: 1.045 },
  p2: { start: 30, growth: 1.03, spikeDay: 24 },
  p3: { start: 25, growth: 1.02 },
  p4: { start: 70, growth: 1.008 },
  p5: { start: 35, growth: 1.035 },
  p6: { start: 28, growth: 1.025 },
  p7: { start: 18, growth: 1.028 },
};

/** Serie diaria de menciones (30 días, demo determinista). p2 incluye un pico atípico (posible señal artificial). */
export function mentionSeries(productId: string): number[] {
  const b = BASES[productId];
  if (!b) return [];
  const rng = seededRng(productId.charCodeAt(1) * 7919);
  return Array.from({ length: 30 }, (_, d) => {
    const weekly = 1 + 0.12 * Math.sin((d / 7) * 2 * Math.PI);
    const noise = 0.9 + rng() * 0.2;
    const spike = b.spikeDay === d ? 4.5 : 1;
    return Math.round(b.start * b.growth ** d * weekly * noise * spike);
  });
}

export const SERIES_END = '2026-12-03';
