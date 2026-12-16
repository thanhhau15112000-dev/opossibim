import type { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger.js';

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const meta: Record<string, unknown> = {
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
    };

    if (req.user?.userId) {
      meta.userId = req.user.userId;
      meta.role = req.user.role;
    }

    if (res.statusCode >= 500) {
      logger.error('HTTP Request Error', meta);
    } else if (res.statusCode >= 400) {
      logger.warn('HTTP Request Warning', meta);
    } else {
      logger.info('HTTP Request', meta);
    }
  });

  next();
}
