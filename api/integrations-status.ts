// GET /api/integrations-status — qué conectores tienen configuración en el servidor.
// Solo booleanos y NOMBRES de variables; nunca valores. Configurado no significa verificado.
import { connectorStatus } from './_lib/connectors.js';
import { ok, rateLimited, readEnv } from './_lib/http.js';

export async function GET(request: Request): Promise<Response> {
  const limited = rateLimited(request, 60);
  if (limited) return limited;
  return ok({ checkedAt: new Date().toISOString(), runtime: 'vercel-node', connectors: connectorStatus(readEnv()) });
}
