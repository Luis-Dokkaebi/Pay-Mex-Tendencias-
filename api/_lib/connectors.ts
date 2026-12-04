// Conectores externos preparados. Cada uno recibe `fetch` inyectado para poder
// probarse sin red. Ninguno se considera "conectado" hasta pasar una prueba real.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { classifyComment, summarizeComments } from '../../src/domain/social.js';
import { TIMEOUT_MS, type Env, type FetchLike } from './http.js';

export interface ConnectorSpec {
  id: string;
  name: string;
  env: string[];
}

export const CONNECTORS: readonly ConnectorSpec[] = [
  { id: 'banxico', name: 'Banxico SIE (tipo de cambio FIX)', env: ['BANXICO_TOKEN'] },
  { id: 'youtube', name: 'YouTube Data API v3', env: ['YOUTUBE_API_KEY'] },
  { id: 'shopify', name: 'Shopify Admin API (OAuth)', env: ['SHOPIFY_API_KEY', 'SHOPIFY_API_SECRET', 'PUBLIC_APP_URL'] },
  { id: 'woocommerce', name: 'WooCommerce REST API', env: ['WOO_STORE_URL', 'WOO_CONSUMER_KEY', 'WOO_CONSUMER_SECRET'] },
  { id: 'magento', name: 'Magento / Adobe Commerce REST API', env: ['MAGENTO_BASE_URL', 'MAGENTO_TOKEN'] },
];

/** Solo indica SI hay configuración; nunca expone valores. Configurado ≠ verificado. */
export function connectorStatus(env: Env): { id: string; name: string; requiredEnv: string[]; configured: boolean }[] {
  return CONNECTORS.map((c) => ({ id: c.id, name: c.name, requiredEnv: c.env, configured: c.env.every((n) => Boolean(env[n]?.trim())) }));
}

const timeout = () => AbortSignal.timeout(TIMEOUT_MS);

// ---------- Banxico ----------

export const BANXICO_FIX_URL = 'https://www.banxico.org.mx/SieAPIRest/service/v1/series/SF43718/datos/oportuno';

export interface FixQuote {
  rate: number;
  date: string; // ISO yyyy-mm-dd
  series: string;
  source: string;
}

export function parseBanxico(body: unknown): FixQuote {
  const series = (body as { bmx?: { series?: { idSerie?: string; datos?: { fecha?: string; dato?: string }[] }[] } })?.bmx?.series?.[0];
  const last = series?.datos?.[series.datos.length - 1];
  const m = last?.fecha?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const rate = Number(last?.dato?.replace(',', ''));
  if (!series || !m || !(rate > 0)) throw new Error('Respuesta de Banxico con formato inesperado');
  return { rate, date: `${m[3]}-${m[2]}-${m[1]}`, series: series.idSerie ?? 'SF43718', source: 'Banco de México — SIE, serie SF43718 (FIX)' };
}

export async function fetchBanxicoFix(fetchImpl: FetchLike, token: string): Promise<FixQuote> {
  const res = await fetchImpl(BANXICO_FIX_URL, { headers: { 'Bmx-Token': token, accept: 'application/json' }, signal: timeout() });
  if (!res.ok) throw new Error(`Banxico respondió HTTP ${res.status}`);
  return parseBanxico(await res.json());
}

// ---------- YouTube ----------

export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function validateQuery(q: string | null): string {
  const v = (q ?? '').trim();
  if (v.length < 2 || v.length > 100) throw new Error('Consulta inválida (2 a 100 caracteres)');
  return v;
}

export async function youtubeSearch(fetchImpl: FetchLike, key: string, q: string) {
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=10&regionCode=MX&relevanceLanguage=es&q=${encodeURIComponent(q)}&key=${encodeURIComponent(key)}`;
  const res = await fetchImpl(url, { signal: timeout() });
  if (!res.ok) throw new Error(`YouTube respondió HTTP ${res.status}`);
  const body = (await res.json()) as { items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; publishedAt?: string } }[] };
  return (body.items ?? [])
    .filter((i) => i.id?.videoId)
    .map((i) => ({ videoId: i.id!.videoId!, title: i.snippet?.title ?? '', channel: i.snippet?.channelTitle ?? '', publishedAt: i.snippet?.publishedAt ?? null }));
}

export async function youtubeCommentIntent(fetchImpl: FetchLike, key: string, videoId: string) {
  if (!VIDEO_ID.test(videoId)) throw new Error('videoId inválido');
  const url = `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${videoId}&maxResults=50&textFormat=plainText&key=${encodeURIComponent(key)}`;
  const res = await fetchImpl(url, { signal: timeout() });
  if (!res.ok) throw new Error(`YouTube respondió HTTP ${res.status}`);
  const body = (await res.json()) as { items?: { snippet?: { topLevelComment?: { snippet?: { textDisplay?: string } } } }[] };
  const texts = (body.items ?? []).map((i) => i.snippet?.topLevelComment?.snippet?.textDisplay ?? '').filter(Boolean);
  return {
    videoId,
    sample: texts.length,
    summary: summarizeComments(texts),
    examples: texts.slice(0, 8).map((t) => ({ text: t.slice(0, 280), analysis: classifyComment(t) })),
  };
}

// ---------- Shopify OAuth ----------

export const SHOPIFY_SCOPES = 'read_products,read_inventory,read_orders';
const SHOP = /^[a-z0-9][a-z0-9-]{0,60}\.myshopify\.com$/;

export function validateShop(shop: string | null): string {
  const s = (shop ?? '').trim().toLowerCase();
  if (!SHOP.test(s)) throw new Error('Dominio de tienda inválido: usa tu-tienda.myshopify.com');
  return s;
}

export function shopifyAuthorizeUrl(shop: string, apiKey: string, appUrl: string, state: string): string {
  const redirect = `${appUrl.replace(/\/$/, '')}/api/shopify-callback`;
  return `https://${shop}/admin/oauth/authorize?client_id=${encodeURIComponent(apiKey)}&scope=${SHOPIFY_SCOPES}&redirect_uri=${encodeURIComponent(redirect)}&state=${state}`;
}

/** Verifica la firma HMAC-SHA256 que Shopify añade al callback. */
export function verifyShopifyHmac(params: URLSearchParams, secret: string): boolean {
  const given = params.get('hmac') ?? '';
  const message = [...params.entries()]
    .filter(([k]) => k !== 'hmac' && k !== 'signature')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  const digest = createHmac('sha256', secret).update(message).digest('hex');
  const a = Buffer.from(digest, 'utf8');
  const b = Buffer.from(given, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

export async function exchangeShopifyCode(fetchImpl: FetchLike, shop: string, apiKey: string, secret: string, code: string): Promise<{ scopes: string[] }> {
  const res = await fetchImpl(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: apiKey, client_secret: secret, code }),
    signal: timeout(),
  });
  if (!res.ok) throw new Error(`Shopify respondió HTTP ${res.status}`);
  const body = (await res.json()) as { access_token?: string; scope?: string };
  if (!body.access_token) throw new Error('Shopify no devolvió token');
  // El token NO se persiste ni se devuelve: falta almacén cifrado por cliente.
  return { scopes: (body.scope ?? '').split(',').filter(Boolean) };
}

// ---------- WooCommerce / Magento: prueba de conexión de solo lectura ----------

function httpsBase(url: string | undefined, name: string): string {
  const u = new URL(url ?? '');
  if (u.protocol !== 'https:') throw new Error(`${name} debe usar https`);
  return u.origin + u.pathname.replace(/\/$/, '');
}

export interface ConnectionTest {
  ok: boolean;
  httpStatus: number;
  detail: string;
}

export async function testWooCommerce(fetchImpl: FetchLike, env: Env): Promise<ConnectionTest> {
  const base = httpsBase(env.WOO_STORE_URL, 'WOO_STORE_URL');
  const auth = Buffer.from(`${env.WOO_CONSUMER_KEY}:${env.WOO_CONSUMER_SECRET}`).toString('base64');
  const res = await fetchImpl(`${base}/wp-json/wc/v3/products?per_page=1`, { headers: { authorization: `Basic ${auth}` }, signal: timeout() });
  const body: unknown = res.ok ? await res.json() : null;
  const okBody = Array.isArray(body);
  return { ok: res.ok && okBody, httpStatus: res.status, detail: res.ok && okBody ? 'Lectura de productos autorizada' : 'La tienda rechazó la lectura o respondió en otro formato' };
}

export async function testMagento(fetchImpl: FetchLike, env: Env): Promise<ConnectionTest> {
  const base = httpsBase(env.MAGENTO_BASE_URL, 'MAGENTO_BASE_URL');
  const res = await fetchImpl(`${base}/rest/V1/store/storeConfigs`, { headers: { authorization: `Bearer ${env.MAGENTO_TOKEN}` }, signal: timeout() });
  const body: unknown = res.ok ? await res.json() : null;
  const okBody = Array.isArray(body);
  return { ok: res.ok && okBody, httpStatus: res.status, detail: res.ok && okBody ? 'Lectura de configuración autorizada' : 'La tienda rechazó la lectura o respondió en otro formato' };
}
