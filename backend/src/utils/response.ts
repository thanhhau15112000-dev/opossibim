import type { Response } from 'express';
import type { ApiResponse, PaginatedResponse, PaginationMeta } from '@opossibim/shared';

export function sendSuccess<T>(
  res: Response,
  data: T,
  message?: string,
  statusCode = 200
) {
  const payload: ApiResponse<T> = {
    success: true,
    data,
    ...(message ? { message } : {}),
  };
  return res.status(statusCode).json(payload);
}

export function sendPaginated<T>(
  res: Response,
  data: T[],
  meta: PaginationMeta,
  message?: string,
  statusCode = 200
) {
  const payload: PaginatedResponse<T> = {
    success: true,
    data,
    meta,
    ...(message ? { message } : {}),
  };
  return res.status(statusCode).json(payload);
}
