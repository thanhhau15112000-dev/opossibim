import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import {
  approveRegistrationSchema, checkInSchema, createRegistrationSchema, rejectRegistrationSchema,
  rosterImportSchema, studentProfileSchema, transferSchema, updateBedSchema, verifyStudentSchema,
} from '../models/dorm.model.js';
import type { SessionUser } from '../models/user.model.js';
import type { NotificationService } from '../services/notification.service.js';
import type { RegistrationService } from '../services/registration.service.js';
import type { StayService } from '../services/stay.service.js';
import type { StudentService } from '../services/student.service.js';
import { HttpError } from '../utils/httpError.js';

const userOf = (res: Response) => res.locals.user as SessionUser;
const ownerScope = (res: Response) => (userOf(res).role === 'ADMIN' ? null : userOf(res).id);
const param = (req: Request) => String(req.params.id);

function parse<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, 'INVALID_INPUT');
  return result.data;
}

export function createStudentController(students: StudentService) {
  return {
    async getOwn(_req: Request, res: Response) {
      res.json({ success: true, data: (await students.getOwn(userOf(res).id)) ?? null });
    },
    async saveOwn(req: Request, res: Response) {
      res.json({ success: true, data: await students.saveOwn(userOf(res).id, parse(studentProfileSchema, req.body)) });
    },
    async listRoster(req: Request, res: Response) {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      res.json({ success: true, data: await students.listRoster(search) });
    },
    async importRoster(req: Request, res: Response) {
      const data = await students.importRoster(parse(rosterImportSchema, req.body));
      res.status(201).json({ success: true, data });
    },
    async listForVerification(_req: Request, res: Response) {
      res.json({ success: true, data: await students.listForVerification() });
    },
    async verifyCard(req: Request, res: Response) {
      const data = await students.verifyCard(userOf(res).id, param(req), parse(verifyStudentSchema, req.body));
      res.json({ success: true, data });
    },
  };
}

export function createRegistrationController(registrations: RegistrationService) {
  return {
    async options(_req: Request, res: Response) {
      res.json({ success: true, data: await registrations.options(userOf(res).id) });
    },
    async list(_req: Request, res: Response) {
      res.json({ success: true, data: await registrations.list(ownerScope(res)) });
    },
    async create(req: Request, res: Response) {
      const data = await registrations.create(userOf(res).id, parse(createRegistrationSchema, req.body));
      res.status(201).json({ success: true, data });
    },
    async approve(req: Request, res: Response) {
      const { note } = parse(approveRegistrationSchema, req.body);
      await registrations.review(userOf(res).id, param(req), 'APPROVED', null, note);
      res.sendStatus(204);
    },
    async reject(req: Request, res: Response) {
      const { reason } = parse(rejectRegistrationSchema, req.body);
      await registrations.review(userOf(res).id, param(req), 'REJECTED', reason, null);
      res.sendStatus(204);
    },
  };
}

export function createStayController(stays: StayService) {
  return {
    async roomBeds(req: Request, res: Response) {
      res.json({ success: true, data: await stays.roomBeds(param(req)) });
    },
    async myRoom(_req: Request, res: Response) {
      res.json({ success: true, data: await stays.myRoom(userOf(res).id) });
    },
    async availableBeds(req: Request, res: Response) {
      const registrationId = typeof req.query.registrationId === 'string' ? req.query.registrationId : '';
      if (!registrationId) throw new HttpError(400, 'INVALID_INPUT');
      res.json({ success: true, data: await stays.availableBeds(registrationId) });
    },
    async updateBed(req: Request, res: Response) {
      await stays.updateBed(param(req), parse(updateBedSchema, req.body));
      res.sendStatus(204);
    },
    async list(req: Request, res: Response) {
      const status = typeof req.query.status === 'string' ? req.query.status : 'ACTIVE';
      if (!['ACTIVE', 'TRANSFERRED', 'COMPLETED'].includes(status)) throw new HttpError(400, 'INVALID_INPUT');
      res.json({ success: true, data: await stays.list(ownerScope(res), status) });
    },
    async checkIn(req: Request, res: Response) {
      res.status(201).json({ success: true, data: await stays.checkIn(parse(checkInSchema, req.body)) });
    },
    async transfer(req: Request, res: Response) {
      res.status(201).json({ success: true, data: await stays.transfer(param(req), parse(transferSchema, req.body)) });
    },
  };
}

export function createNotificationController(notifications: NotificationService) {
  return {
    async list(_req: Request, res: Response) {
      res.json({ success: true, data: await notifications.list(userOf(res).id) });
    },
    async markRead(req: Request, res: Response) {
      await notifications.markRead(userOf(res).id, param(req));
      res.sendStatus(204);
    },
    async markAllRead(_req: Request, res: Response) {
      await notifications.markAllRead(userOf(res).id);
      res.sendStatus(204);
    },
  };
}
