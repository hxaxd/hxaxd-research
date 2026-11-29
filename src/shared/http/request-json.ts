import type { ApiErrorResponse } from './api-error';

export class HttpError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) { super(message); }
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    const { message, code } = (data as ApiErrorResponse).error;
    throw new HttpError(message, response.status, code);
  }
  return data as T;
}
