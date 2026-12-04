// GET /api/shopify-callback — valida state + HMAC, canjea el código y confirma permisos.
// El token NO se guarda (falta almacén cifrado por cliente): se reporta solo el resultado.
import { exchangeShopifyCode, safeEqual, validateShop, verifyShopifyHmac } from './_lib/connectors.js';
import { errorMessage, fail, missingEnv, ok, readEnv, requiresAuthorization } from './_lib/http.js';

function cookie(request: Request, name: string): string {
  const raw = request.headers.get('cookie') ?? '';
  const hit = raw.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : '';
}

export async function handleShopifyCallback(request: Request, env = readEnv(), fetchImpl: typeof fetch = fetch): Promise<Response> {
  const missing = missingEnv(env, ['SHOPIFY_API_KEY', 'SHOPIFY_API_SECRET']);
  if (missing.length) return requiresAuthorization(missing);
  const params = new URL(request.url).searchParams;
  let shop: string;
  try {
    shop = validateShop(params.get('shop'));
  } catch (e) {
    return fail(400, errorMessage(e));
  }
  if (!safeEqual(params.get('state') ?? '', cookie(request, 'pmx_shopify_state'))) return fail(401, 'state inválido o expirado');
  if (!verifyShopifyHmac(params, env.SHOPIFY_API_SECRET!)) return fail(401, 'Firma HMAC inválida');
  const code = params.get('code');
  if (!code) return fail(400, 'Falta code');
  try {
    const { scopes } = await exchangeShopifyCode(fetchImpl, shop, env.SHOPIFY_API_KEY!, env.SHOPIFY_API_SECRET!, code);
    return ok({ shop, connected: true, scopes, verifiedAt: new Date().toISOString(), note: 'Token no persistido: falta almacén cifrado por cliente.' });
  } catch (e) {
    return fail(502, errorMessage(e));
  }
}

export const GET = (request: Request): Promise<Response> => handleShopifyCallback(request);
