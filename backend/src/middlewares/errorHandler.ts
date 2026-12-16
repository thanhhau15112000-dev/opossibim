import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import type { ApiErrorResponse } from '@opossibim/shared';
import { AppError } from '../utils/appError.js';
import { logger } from '../utils/logger.js';

function formatZodErrors(error: ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(AppError.notFound(`Không tìm thấy API: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  // 1. Known application error
  if (err instanceof AppError) {
    const payload: ApiErrorResponse = {
      success: false,
      message: err.message,
      code: err.code,
      ...(err.errors ? { errors: err.errors } : {}),
    };
    return res.status(err.statusCode).json(payload);
  }

  // 2. Zod validation error
  if (err instanceof ZodError) {
    const payload: ApiErrorResponse = {
      success: false,
      message: 'Dữ liệu đầu vào không hợp lệ',
      code: 'VALIDATION_ERROR',
      errors: formatZodErrors(err),
    };
    return res.status(400).json(payload);
  }

  // 3. Prisma database unavailable / initialization error
  if (err instanceof Prisma.PrismaClientInitializationError) {
    logger.error('Database Connection Error', {
      method: req.method,
      path: req.originalUrl,
      error: err.message,
    });
    const payload: ApiErrorResponse = {
      success: false,
      message:
        'Chưa kết nối được PostgreSQL (cổng 5432). Hãy bật Docker Desktop và chạy: docker compose up -d, db:push, db:seed',
      code: 'DATABASE_UNAVAILABLE',
    };
    return res.status(503).json(payload);
  }

  // 4. Prisma known request errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : 'dữ liệu';
      const payload: ApiErrorResponse = {
        success: false,
        message: `Dữ liệu bị trùng lặp (${target})`,
        code: 'CONFLICT',
      };
      return res.status(409).json(payload);
    }

    if (err.code === 'P2025') {
      const payload: ApiErrorResponse = {
        success: false,
        message: 'Không tìm thấy bản ghi yêu cầu',
        code: 'NOT_FOUND',
      };
      return res.status(404).json(payload);
    }

    if (err.code === 'P2003') {
      const payload: ApiErrorResponse = {
        success: false,
        message: 'Thao tác vi phạm ràng buộc liên kết dữ liệu',
        code: 'BAD_REQUEST',
      };
      return res.status(400).json(payload);
    }
  }

  // 4. JWT errors
  if (
    err instanceof Error &&
    (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')
  ) {
    const payload: ApiErrorResponse = {
      success: false,
      message:
        err.name === 'TokenExpiredError'
          ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại'
          : 'Token xác thực không hợp lệ',
      code: 'UNAUTHORIZED',
    };
    return res.status(401).json(payload);
  }

  // 5. CORS origin rejection
  if (err instanceof Error && err.message.includes('not allowed by CORS')) {
    const payload: ApiErrorResponse = {
      success: false,
      message: err.message,
      code: 'FORBIDDEN',
    };
    return res.status(403).json(payload);
  }

  // 6. Unexpected server error
  logger.error('Unhandled API Error', {
    method: req.method,
    path: req.originalUrl,
    error: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
  });

  const payload: ApiErrorResponse = {
    success: false,
    message: 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau',
    code: 'INTERNAL_SERVER_ERROR',
  };
  return res.status(500).json(payload);
}
