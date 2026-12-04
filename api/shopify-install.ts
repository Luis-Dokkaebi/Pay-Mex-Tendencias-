// GET /api/shopify-install?shop=tienda.myshopify.com — inicia OAuth de Shopify (solo lectura).
import { randomBytes } from 'node:crypto';
import { shopifyAuthorizeUrl, validateShop } from './_lib/connectors.js';
import { errorMessage, fail, missingEnv, rateLimited, readEnv, requiresAuthorization } from './_lib/http.js';

export async function handleShopifyInstall(request: Request, env = readEnv()): Promise<Response> {
  const limited = rateLimited(request, 10);
  if (limited) return limited;
  const missing = missingEnv(env, ['SHOPIFY_API_KEY', 'SHOPIFY_API_SECRET', 'PUBLIC_APP_URL']);
  if (missing.length) return requiresAuthorization(missing);
  let shop: string;
  try {
    shop = validateShop(new URL(request.url).searchParams.get('shop'));
  } catch (e) {
    return fail(400, errorMessage(e));
  }
  const state = randomBytes(16).toString('hex');
  return new Response(null, {
    status: 302,
    headers: {
      location: shopifyAuthorizeUrl(shop, env.SHOPIFY_API_KEY!, env.PUBLIC_APP_URL!, state),
      'set-cookie': `pmx_shopify_state=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      'cache-control': 'no-store',
    },
  });
}

export const GET = (request: Request): Promise<Response> => handleShopifyInstall(request);
