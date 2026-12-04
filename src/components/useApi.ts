// Lectura de las funciones /api con estados explícitos (cargando / ok / error).
// Reintentos acotados: un reintento ante error de red; nunca ante 4xx/503 (configuración).
import { useEffect, useState } from 'react';

export type ApiState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; httpStatus: number | null; error: string };

const RETRY_DELAY_MS = 800;

export async function fetchEnvelope<T>(url: string, signal?: AbortSignal, retries = 1): Promise<ApiState<T>> {
  try {
    const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('application/json')) return { status: 'error', httpStatus: res.status, error: 'El servidor no expone esta API (¿vista previa sin funciones?)' };
    const body = (await res.json()) as { success?: boolean; data?: T; error?: string };
    if (res.ok && body.success && body.data !== undefined) return { status: 'ok', data: body.data };
    return { status: 'error', httpStatus: res.status, error: body.error ?? `HTTP ${res.status}` };
  } catch (e) {
    if (signal?.aborted) return { status: 'loading' };
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      return fetchEnvelope<T>(url, signal, retries - 1);
    }
    return { status: 'error', httpStatus: null, error: e instanceof Error ? e.message : 'Error de red' };
  }
}

export function useApi<T>(url: string | null): ApiState<T> {
  const [state, setState] = useState<ApiState<T>>({ status: 'loading' });
  useEffect(() => {
    if (!url) return undefined;
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    fetchEnvelope<T>(url, ctrl.signal).then((s) => {
      if (!ctrl.signal.aborted) setState(s);
    });
    return () => ctrl.abort();
  }, [url]);
  return state;
}

export interface ConnectorStatusDto {
  checkedAt: string;
  runtime: string;
  connectors: { id: string; name: string; requiredEnv: string[]; configured: boolean }[];
}
