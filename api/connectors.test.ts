import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { connectorStatus, parseBanxico, shopifyAuthorizeUrl, validateShop, verifyShopifyHmac } from './_lib/connectors';
import { handleFx } from './fx';
import { handleYoutube } from './youtube';
import { handleShopifyInstall } from './shopify-install';
import { handleShopifyCallback } from './shopify-callback';
import { handleConnectorTest } from './connector-test';
import { GET as status } from './integrations-status';

const req = (url: string, headers: Record<string, string> = {}) =>
  new Request(url, { headers: { 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}`, ...headers } });
const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const BANXICO_BODY = { bmx: { series: [{ idSerie: 'SF43718', datos: [{ fecha: '03/12/2026', dato: '18.2345' }] }] } };

describe('conectores: sin credenciales nunca se simula conexión', () => {
  it('integrations-status no expone valores, solo booleanos', async () => {
    const body = await (await status(req('https://x/api/integrations-status'))).json();
    expect(body.success).toBe(true);
    expect(JSON.stringify(body)).not.toMatch(/secret-value/);
    for (const c of body.data.connectors) expect(typeof c.configured).toBe('boolean');
  });

  it('connectorStatus marca configurado solo con todas las variables', () => {
    const s = connectorStatus({ SHOPIFY_API_KEY: 'k', SHOPIFY_API_SECRET: 'secret-value', BANXICO_TOKEN: ' ' });
    expect(s.find((c) => c.id === 'shopify')!.configured).toBe(false);
    expect(s.find((c) => c.id === 'banxico')!.configured).toBe(false);
    expect(JSON.stringify(s)).not.toContain('secret-value');
  });

  it.each([
    ['fx', () => handleFx(req('https://x/api/fx'), {})],
    ['youtube', () => handleYoutube(req('https://x/api/youtube?q=termo'), {})],
    ['shopify', () => handleShopifyInstall(req('https://x/api/shopify-install?shop=a.myshopify.com'), {})],
    ['woo', () => handleConnectorTest(req('https://x/api/connector-test?id=woocommerce'), {})],
  ])('%s responde 503 REQUIERE AUTORIZACIÓN', async (_n, call) => {
    const res = await call();
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/REQUIERE AUTORIZACIÓN/);
  });
});

describe('Banxico FIX', () => {
  it('parsea fecha dd/mm/yyyy y valor', () => {
    expect(parseBanxico(BANXICO_BODY)).toMatchObject({ rate: 18.2345, date: '2026-12-03', series: 'SF43718' });
  });
  it('rechaza formato inesperado', () => {
    expect(() => parseBanxico({ bmx: { series: [{ datos: [{ fecha: 'x', dato: 'N/E' }] }] } })).toThrow(/formato/);
  });
  it('envía Bmx-Token y devuelve la cotización', async () => {
    const f = vi.fn(async () => jsonRes(BANXICO_BODY));
    const res = await handleFx(req('https://x/api/fx'), { BANXICO_TOKEN: 't' }, f as unknown as typeof fetch);
    const body = await res.json();
    expect(body.data.rate).toBe(18.2345);
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>)['Bmx-Token']).toBe('t');
  });
  it('error HTTP del proveedor → 502 sin filtrar token', async () => {
    const f = vi.fn(async () => jsonRes({}, 401));
    const res = await handleFx(req('https://x/api/fx'), { BANXICO_TOKEN: 'token-secreto' }, f as unknown as typeof fetch);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('token-secreto');
  });
});

describe('YouTube', () => {
  it('valida consulta y videoId', async () => {
    const env = { YOUTUBE_API_KEY: 'k' };
    expect((await handleYoutube(req('https://x/api/youtube?q=a'), env)).status).toBe(400);
    expect((await handleYoutube(req('https://x/api/youtube?video=../etc'), env)).status).toBe(400);
  });
  it('clasifica intención de compra de comentarios reales devueltos por la API', async () => {
    const items = ['¿Dónde lo compro? lo quiero', 'precio por favor', 'llegó roto, mala calidad', 'qué bonito'].map((t) => ({
      snippet: { topLevelComment: { snippet: { textDisplay: t } } },
    }));
    const f = vi.fn(async () => jsonRes({ items }));
    const res = await handleYoutube(req('https://x/api/youtube?video=dQw4w9WgXcQ'), { YOUTUBE_API_KEY: 'k' }, f as unknown as typeof fetch);
    const body = await res.json();
    expect(body.data.sample).toBe(4);
    expect(body.data.summary.anyIntentShare).toBeGreaterThan(0);
    expect(body.data.summary.objections + body.data.summary.byKind['queja']).toBeGreaterThanOrEqual(1);
  });
});

describe('Shopify OAuth', () => {
  it('valida dominio myshopify', () => {
    expect(validateShop('Mi-Tienda.myshopify.com')).toBe('mi-tienda.myshopify.com');
    expect(() => validateShop('evil.com')).toThrow();
    expect(() => validateShop('a.myshopify.com.evil.com')).toThrow();
  });
  it('construye URL de autorización con permisos de solo lectura', () => {
    const u = new URL(shopifyAuthorizeUrl('a.myshopify.com', 'key', 'https://app.example/', 'st'));
    expect(u.searchParams.get('scope')).toBe('read_products,read_inventory,read_orders');
    expect(u.searchParams.get('redirect_uri')).toBe('https://app.example/api/shopify-callback');
  });
  it('install redirige y fija cookie de state HttpOnly', async () => {
    const env = { SHOPIFY_API_KEY: 'k', SHOPIFY_API_SECRET: 's', PUBLIC_APP_URL: 'https://app.example' };
    const res = await handleShopifyInstall(req('https://x/api/shopify-install?shop=a.myshopify.com'), env);
    expect(res.status).toBe(302);
    expect(res.headers.get('set-cookie')).toMatch(/HttpOnly; Secure/);
  });
  it('verifica HMAC y rechaza manipulación', () => {
    const p = new URLSearchParams({ code: 'c', shop: 'a.myshopify.com', state: 'st', timestamp: '1' });
    const hmac = createHmac('sha256', 'sec').update('code=c&shop=a.myshopify.com&state=st&timestamp=1').digest('hex');
    p.set('hmac', hmac);
    expect(verifyShopifyHmac(p, 'sec')).toBe(true);
    p.set('code', 'otro');
    expect(verifyShopifyHmac(p, 'sec')).toBe(false);
  });
  it('callback: state distinto → 401; correcto → canjea sin devolver token', async () => {
    const env = { SHOPIFY_API_KEY: 'k', SHOPIFY_API_SECRET: 'sec' };
    const qs = 'code=c&shop=a.myshopify.com&state=st&timestamp=1';
    const hmac = createHmac('sha256', 'sec').update(qs).digest('hex');
    const url = `https://x/api/shopify-callback?${qs}&hmac=${hmac}`;
    expect((await handleShopifyCallback(req(url, { cookie: 'pmx_shopify_state=otro' }), env)).status).toBe(401);
    const f = vi.fn(async () => jsonRes({ access_token: 'shpat_SECRETO', scope: 'read_products,read_orders' }));
    const res = await handleShopifyCallback(req(url, { cookie: 'pmx_shopify_state=st' }), env, f as unknown as typeof fetch);
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain('shpat_SECRETO');
    expect(JSON.parse(text).data.scopes).toEqual(['read_products', 'read_orders']);
  });
});

describe('WooCommerce / Magento', () => {
  const woo = { WOO_STORE_URL: 'https://tienda.example', WOO_CONSUMER_KEY: 'ck', WOO_CONSUMER_SECRET: 'cs' };
  it('Woo: lectura autorizada → ok', async () => {
    const f = vi.fn(async () => jsonRes([{ id: 1 }]));
    const body = await (await handleConnectorTest(req('https://x/api/connector-test?id=woocommerce'), woo, f as unknown as typeof fetch)).json();
    expect(body.data.ok).toBe(true);
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('https://tienda.example/wp-json/wc/v3/products?per_page=1');
  });
  it('Woo: 401 → ok=false (no se marca conectado)', async () => {
    const f = vi.fn(async () => jsonRes({ code: 'woocommerce_rest_cannot_view' }, 401));
    const body = await (await handleConnectorTest(req('https://x/api/connector-test?id=woocommerce'), woo, f as unknown as typeof fetch)).json();
    expect(body.data).toMatchObject({ ok: false, httpStatus: 401 });
  });
  it('Woo: URL http rechazada', async () => {
    const res = await handleConnectorTest(req('https://x/api/connector-test?id=woocommerce'), { ...woo, WOO_STORE_URL: 'http://tienda.example' });
    expect(res.status).toBe(502);
  });
  it('Magento: usa Bearer y valida forma de respuesta', async () => {
    const f = vi.fn(async () => jsonRes([{ code: 'default' }]));
    const env = { MAGENTO_BASE_URL: 'https://m.example', MAGENTO_TOKEN: 'tok' };
    const body = await (await handleConnectorTest(req('https://x/api/connector-test?id=magento'), env, f as unknown as typeof fetch)).json();
    expect(body.data.ok).toBe(true);
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
  });
  it('id desconocido → 400', async () => {
    expect((await handleConnectorTest(req('https://x/api/connector-test?id=x'), {})).status).toBe(400);
  });
});
