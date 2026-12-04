// GET /api/youtube?q=… (búsqueda MX) o ?video=ID (intención de compra en comentarios).
// Requiere YOUTUBE_API_KEY. Analiza con el mismo clasificador de AG-01..AG-14.
import { validateQuery, VIDEO_ID, youtubeCommentIntent, youtubeSearch } from './_lib/connectors.js';
import { errorMessage, fail, missingEnv, ok, rateLimited, readEnv, requiresAuthorization } from './_lib/http.js';

export async function handleYoutube(request: Request, env = readEnv(), fetchImpl: typeof fetch = fetch): Promise<Response> {
  const limited = rateLimited(request, 20);
  if (limited) return limited;
  const missing = missingEnv(env, ['YOUTUBE_API_KEY']);
  if (missing.length) return requiresAuthorization(missing);
  const params = new URL(request.url).searchParams;
  const video = params.get('video');
  try {
    if (video !== null) {
      if (!VIDEO_ID.test(video)) return fail(400, 'videoId inválido');
      return ok(await youtubeCommentIntent(fetchImpl, env.YOUTUBE_API_KEY!, video));
    }
    let q: string;
    try {
      q = validateQuery(params.get('q'));
    } catch (e) {
      return fail(400, errorMessage(e));
    }
    return ok({ query: q, results: await youtubeSearch(fetchImpl, env.YOUTUBE_API_KEY!, q) });
  } catch (e) {
    return fail(502, errorMessage(e));
  }
}

export const GET = (request: Request): Promise<Response> => handleYoutube(request);
