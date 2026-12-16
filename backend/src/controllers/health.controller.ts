import type { Request, Response } from 'express';
import type { HealthResponse } from '@opossibim/shared';
import { checkDatabaseHealth } from '../config/prisma.js';

export const healthController = {
  async getHealth(_req: Request, res: Response) {
    const database = await checkDatabaseHealth();
    const payload: HealthResponse = {
      status: 'ok',
      service: 'opossibim-backend',
      database,
      timestamp: new Date().toISOString(),
    };
    res.json(payload);
  },
};
