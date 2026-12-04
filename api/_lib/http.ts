// Utilidades HTTP para funciones serverless de Pay Mex.
// Sobre uniforme { success, data, error }, límite de tasa básico y cabeceras seguras.
// Los secretos se leen solo aquí (servidor). Nunca se devuelven en respuestas.

export interface Envelope<T> {
  success: boolean;
  data: T | null;
  error: string | null;
}

const SECURITY_HEADERS: Record<string, string> = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export function json<T>(status: number, body: Envelope<T>, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...SECURITY_HEADERS, ...extra } });
}

export const ok = <T>(data: T, extra: Record<string, string> = {}): Response => json(200, { success: true, data, error: null }, extra);
export const fail = (status: number, error: string): Response => json(status, { success: false, data: null, error });

export type Env = Record<string, string | undefined>;

export const readEnv = (): Env => (typeof process !== 'undefined' ? process.env : {});

export function missingEnv(env: Env, names: readonly string[]): string[] {
  return names.filter((n) => !env[n] || !env[n]!.trim());
}

/** Respuesta estándar cuando un conector no tiene credenciales: no se simula una conexión. */
export function requiresAuthorization(missing: readonly string[]): Response {
  return fail(503, `REQUIERE AUTORIZACIÓN: faltan variables de servidor ${missing.join(', ')}. No se simuló ninguna conexión.`);
}

// Límite de tasa en memoria por instancia (mejor esfuerzo; no es global entre instancias).
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimited(request: Request, limit = 30, windowMs = 60_000, now = Date.now()): Response | null {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const b = buckets.get(ip);
  if (!b || b.reset < now) {
    buckets.set(ip, { count: 1, reset: now + windowMs });
    return null;
  }
  if (b.count >= limit) return fail(429, 'Demasiadas solicitudes. Intenta en un minuto.');
  buckets.set(ip, { ...b, count: b.count + 1 });
  return null;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export const TIMEOUT_MS = 8000;

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.name === 'TimeoutError' ? 'Tiempo de espera agotado con el servicio externo' : e.message;
  return 'Error inesperado';
}
