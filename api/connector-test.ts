// GET /api/connector-test?id=woocommerce|magento|banxico — prueba real de solo lectura.
// Si faltan credenciales responde REQUIERE AUTORIZACIÓN; nunca simula éxito.
import { fetchBanxicoFix, testMagento, testWooCommerce, CONNECTORS } from './_lib/connectors.js';
import { errorMessage, fail, missingEnv, ok, rateLimited, readEnv, requiresAuthorization } from './_lib/http.js';

const TESTABLE = ['woocommerce', 'magento', 'banxico'] as const;
type Testable = (typeof TESTABLE)[number];

export async function handleConnectorTest(request: Request, env = readEnv(), fetchImpl: typeof fetch = fetch): Promise<Response> {
  const limited = rateLimited(request, 10);
  if (limited) return limited;
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!(TESTABLE as readonly string[]).includes(id)) return fail(400, `id debe ser uno de: ${TESTABLE.join(', ')}`);
  const spec = CONNECTORS.find((c) => c.id === id)!;
  const missing = missingEnv(env, spec.env);
  if (missing.length) return requiresAuthorization(missing);
  const testedAt = new Date().toISOString();
  try {
    const which = id as Testable;
    if (which === 'banxico') {
      const q = await fetchBanxicoFix(fetchImpl, env.BANXICO_TOKEN!);
      return ok({ id, ok: true, httpStatus: 200, detail: `FIX ${q.rate} del ${q.date}`, testedAt });
    }
    const result = which === 'woocommerce' ? await testWooCommerce(fetchImpl, env) : await testMagento(fetchImpl, env);
    return ok({ id, ...result, testedAt });
  } catch (e) {
    return fail(502, errorMessage(e));
  }
}

export const GET = (request: Request): Promise<Response> => handleConnectorTest(request);
