import { z } from 'zod';

export const apiErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), requestId: z.string() }),
});
export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;

// Each server bundle can have its own ApiError class.
const brand = Symbol.for('hxaxd-research.api-error');

export class ApiError extends Error {
  readonly [brand] = true;

  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError ||
    (typeof error === 'object' && error !== null && brand in error)
  );
}
