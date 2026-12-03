const API_BASE_URL = import.meta.env.VITE_API_URL?.trim();
const SESSION_TOKEN_KEY = 'preuvileo_api_session_token';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'headers'> {
  token?: string;
  headers?: HeadersInit;
}

export function isApiConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

export function getApiSessionToken(): string | null {
  if (!isApiConfigured() || typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
}

export function setApiSessionToken(token: string): void {
  if (!isApiConfigured() || typeof window === 'undefined') {
    throw new Error('Impossible de conserver une session API hors du navigateur.');
  }
  window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
}

export function clearApiSessionToken(): void {
  if (!isApiConfigured() || typeof window === 'undefined') return;
  window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function apiRequest<T>(
  path: string,
  decode: (payload: unknown) => T,
  options: ApiRequestOptions = {},
): Promise<T | undefined> {
  if (!isApiConfigured()) {
    throw new Error('VITE_API_URL is not configured; the API client remains disabled.');
  }

  const { headers: suppliedHeaders, token, ...requestOptions } = options;
  const headers = new Headers(suppliedHeaders);
  if (requestOptions.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const sessionToken = token ?? getApiSessionToken();
  if (sessionToken) headers.set('Authorization', `Bearer ${sessionToken}`);
  const response = await fetch(
    `${API_BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`,
    { ...requestOptions, headers },
  );
  if (response.status === 204) return undefined;

  const payload: unknown = await response.json();
  if (!response.ok) {
    const body = isRecord(payload) && isRecord(payload.error) ? payload.error : {};
    throw new ApiClientError(
      response.status,
      typeof body.code === 'string' ? body.code : 'UNKNOWN_ERROR',
      typeof body.message === 'string' ? body.message : 'La requête a échoué.',
      body.details,
    );
  }
  return decode(payload);
}
