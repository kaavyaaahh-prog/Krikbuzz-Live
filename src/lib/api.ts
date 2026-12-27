import { apiUrl } from './config.ts';

let authTokenInMemory: string | null = null;

export function setAuthToken(token: string | null) {
  authTokenInMemory = token;
}

export function getAuthToken(): string | null {
  return authTokenInMemory;
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { timeoutMs, signal: callerSignal, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers || {});
  if (fetchOptions.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authTokenInMemory) {
    headers.set('Authorization', `Bearer ${authTokenInMemory}`);
  }

  let controller: AbortController | null = null;
  let timer: number | null = null;
  let timedOut = false;

  if (timeoutMs && timeoutMs > 0) {
    controller = new AbortController();
    if (callerSignal) {
      if (callerSignal.aborted) {
        controller.abort();
      } else {
        callerSignal.addEventListener('abort', () => controller?.abort(), { once: true });
      }
    }
    timer = window.setTimeout(() => {
      timedOut = true;
      controller?.abort();
    }, timeoutMs);
  }

  try {
    const res = await fetch(apiUrl(path), {
      ...fetchOptions,
      headers,
      signal: controller ? controller.signal : callerSignal,
    });

    let payload: Record<string, unknown> = {};
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = (await res.json()) as Record<string, unknown>;
    }

    if (!res.ok) {
      const errMsg =
        typeof payload.error === 'string'
          ? payload.error
          : `Request failed with status ${res.status}`;
      throw new ApiError(errMsg, res.status, payload);
    }

    return payload as T;
  } catch (err) {
    if (timedOut) {
      throw new ApiError('Request timed out. Please try again.', 408);
    }
    throw err;
  } finally {
    if (timer !== null) {
      window.clearTimeout(timer);
    }
  }
}
