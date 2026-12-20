/** A client error. `code` tells the UI which message to show; the status alone stays the contract. */
export class HttpError extends Error {
  constructor(readonly status: number, readonly code?: string) {
    super(code ?? `HTTP ${status}`);
  }
}

/** Maps D1 constraint failures raised inside a write to client errors. */
export function constraintError(error: unknown): HttpError | null {
  const text = String(error);
  if (text.includes('INVALID_ASSIGNMENT')) return new HttpError(400, 'INVALID_ASSIGNMENT');
  if (text.includes('OVERLAP') || text.includes('UNIQUE constraint failed')) return new HttpError(409, 'CONFLICT');
  return null;
}
