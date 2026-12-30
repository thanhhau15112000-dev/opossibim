import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import {
  cancelMaintenanceSchema,
  completeMaintenanceSchema,
  createMaintenanceSchema,
} from '../models/maintenance.model.js';
import type { SessionUser } from '../models/user.model.js';
import type { MaintenanceService } from '../services/maintenance.service.js';
import { HttpError } from '../utils/httpError.js';

const userOf = (res: Response) => res.locals.user as SessionUser;
const param = (req: Request) => String(req.params.id);

function parse<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, 'INVALID_INPUT');
  return result.data;
}

export function createMaintenanceController(maintenance: MaintenanceService) {
  return {
    async list(_req: Request, res: Response) {
      res.json({ success: true, data: await maintenance.list(userOf(res)) });
    },
    async create(req: Request, res: Response) {
      const data = await maintenance.create(userOf(res), parse(createMaintenanceSchema, req.body));
      res.status(201).json({ success: true, data });
    },
    async start(req: Request, res: Response) {
      await maintenance.start(param(req));
      res.sendStatus(204);
    },
    async complete(req: Request, res: Response) {
      await maintenance.complete(param(req), parse(completeMaintenanceSchema, req.body));
      res.sendStatus(204);
    },
    async cancel(req: Request, res: Response) {
      await maintenance.cancel(param(req), parse(cancelMaintenanceSchema, req.body));
      res.sendStatus(204);
    },
  };
}
