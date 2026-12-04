// GET /api/fx — tipo de cambio FIX USD/MXN desde Banxico SIE (requiere BANXICO_TOKEN).
import { fetchBanxicoFix } from './_lib/connectors.js';
import { errorMessage, fail, missingEnv, ok, rateLimited, readEnv, requiresAuthorization } from './_lib/http.js';

export async function handleFx(request: Request, env = readEnv(), fetchImpl: typeof fetch = fetch): Promise<Response> {
  const limited = rateLimited(request);
  if (limited) return limited;
  const missing = missingEnv(env, ['BANXICO_TOKEN']);
  if (missing.length) return requiresAuthorization(missing);
  try {
    const quote = await fetchBanxicoFix(fetchImpl, env.BANXICO_TOKEN!);
    return ok({ pair: 'USD/MXN', ...quote, kind: 'oficial FIX (referencia, no tipo de operación)' }, { 'cache-control': 's-maxage=3600' });
  } catch (e) {
    return fail(502, errorMessage(e));
  }
}

export const GET = (request: Request): Promise<Response> => handleFx(request);
