// Aislamiento por cliente en el navegador: cada cliente (?cliente=slug) usa su
// propio espacio de almacenamiento local. No sustituye el aislamiento de servidor
// (pendiente: base de datos por cliente), pero evita mezclar estados en un mismo equipo.

const CLIENT_RE = /^[a-z0-9-]{1,32}$/;

export function currentClient(search: string = typeof window !== 'undefined' ? window.location.search : ''): string {
  const raw = new URLSearchParams(search).get('cliente')?.trim().toLowerCase() ?? '';
  return CLIENT_RE.test(raw) ? raw : 'demo';
}

/** Clave de almacenamiento con espacio de nombres por cliente. */
export function clientKey(base: string, client: string = currentClient()): string {
  return `${base}::${client}`;
}
