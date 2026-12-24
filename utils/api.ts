import { Platform } from 'react-native';

const DEFAULT_API_BASE = 'http://localhost:8080';

export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || DEFAULT_API_BASE).replace(/\/+$/, '');

const DEFAULT_TIMEOUT_MS = Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS) || 4000;

export type ApiErrorPayload = {
  code?: string;
  message?: string;
  path?: string;
  fieldErrors?: Record<string, string>;
};

export type ApiEnvelope<T> = {
  success: boolean;
  data?: T;
  error?: ApiErrorPayload;
  timestamp?: string;
};

export type ApiResult<T> =
  | {
      ok: true;
      status: number;
      data: T;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      fieldErrors?: Record<string, string>;
      offline?: boolean;
    };

type TransportHooks = {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<boolean>;
  onUnauthorized?: () => void;
};

let transportHooks: TransportHooks = {
  getAccessToken: () => null,
  refreshAccessToken: async () => false,
};

export function configureAuthTransport(hooks: TransportHooks) {
  transportHooks = hooks;
}

export function getClientPlatform(): 'web' | 'native' {
  return Platform.OS === 'web' ? 'web' : 'native';
}

export function readBrowserCookie(name: string): string | null {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !document.cookie) {
    return null;
  }
  const pairs = document.cookie.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(eqIndex + 1).trim());
    }
  }
  return null;
}

function formatNetworkError(err: unknown): { code: string; message: string; offline: boolean } {
  const isAbort = err instanceof Error && err.name === 'AbortError';
  return {
    code: isAbort ? 'REQUEST_TIMEOUT' : 'BACKEND_UNREACHABLE',
    message: isAbort
      ? 'Request timed out. Please check that the Loop server is running and try again.'
      : 'Cannot reach the Loop server right now. Check your connection or try again shortly.',
    offline: true,
  };
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit & { timeoutMs?: number; skipAuth?: boolean; _retriedRefresh?: boolean }
): Promise<ApiResult<T>> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
    skipAuth = false,
    _retriedRefresh = false,
    ...fetchOptions
  } = options ?? {};

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const platform = getClientPlatform();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Client-Platform': platform,
    ...(fetchOptions.headers as Record<string, string> | undefined),
  };

  if (!skipAuth) {
    const accessToken = transportHooks.getAccessToken();
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
  }

  if (platform === 'web') {
    const xsrf = readBrowserCookie('XSRF-TOKEN');
    if (xsrf) {
      headers['X-XSRF-TOKEN'] = xsrf;
    }
  }

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      credentials: platform === 'web' ? 'include' : fetchOptions.credentials,
      signal: controller.signal,
      headers,
    });

    if (
      response.status === 401 &&
      !skipAuth &&
      !_retriedRefresh &&
      !path.startsWith('/api/v1/auth/')
    ) {
      clearTimeout(timer);
      const refreshed = await transportHooks.refreshAccessToken();
      if (refreshed) {
        return apiRequest<T>(path, { ...options, _retriedRefresh: true });
      }
      transportHooks.onUnauthorized?.();
    }

    let parsed: ApiEnvelope<T> | T | null = null;
    try {
      parsed = (await response.json()) as ApiEnvelope<T> | T;
    } catch {
      parsed = null;
    }

    const isEnvelope =
      parsed !== null &&
      typeof parsed === 'object' &&
      'success' in parsed &&
      typeof (parsed as ApiEnvelope<T>).success === 'boolean';

    if (response.ok) {
      if (isEnvelope) {
        const env = parsed as ApiEnvelope<T>;
        return { ok: true, status: response.status, data: env.data as T };
      }
      return { ok: true, status: response.status, data: parsed as T };
    }

    const errPayload = isEnvelope ? (parsed as ApiEnvelope<T>).error : undefined;
    return {
      ok: false,
      status: response.status,
      code: errPayload?.code ?? `HTTP_${response.status}`,
      message: errPayload?.message ?? 'Request failed.',
      fieldErrors: errPayload?.fieldErrors,
    };
  } catch (err) {
    const net = formatNetworkError(err);
    return {
      ok: false,
      status: 0,
      code: net.code,
      message: net.message,
      offline: true,
    };
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit & { timeoutMs?: number }
): Promise<T | null> {
  const res = await apiRequest<T>(path, { ...options, skipAuth: true });
  if (!res.ok) return null;
  return res.data;
}
