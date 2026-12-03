const API_BASE_URL = import.meta.env.VITE_API_URL;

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function apiRequest<T>(
  path: string,
  decode: (payload: unknown) => T,
  options: ApiRequestOptions = {},
): Promise<T | undefined> {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_URL is not configured; the API client remains disabled.');
  }

  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  const response = await fetch(
    `${API_BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`,
    { ...options, headers },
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
