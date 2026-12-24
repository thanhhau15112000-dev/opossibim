import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import {
  closePeriodSchema, closeReviewSchema, matchSchema, month, rateSchema, studentEventSchema,
} from '../models/invoice.model.js';
import type { SessionUser } from '../models/user.model.js';
import type { InvoiceService } from '../services/invoice.service.js';
import { HttpError } from '../utils/httpError.js';

const userOf = (res: Response) => res.locals.user as SessionUser;
const ownerScope = (res: Response) => (userOf(res).role === 'ADMIN' ? null : userOf(res).id);
const param = (req: Request) => String(req.params.id);

function parse<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, 'INVALID_INPUT');
  return result.data;
}

export function createInvoiceController(invoices: InvoiceService) {
  return {
    async rates(_req: Request, res: Response) {
      res.json({ success: true, data: await invoices.rates() });
    },
    async addRate(req: Request, res: Response) {
      res.status(201).json({ success: true, data: await invoices.addRate(userOf(res).id, parse(rateSchema, req.body)) });
    },
    async period(req: Request, res: Response) {
      res.json({ success: true, data: await invoices.period(parse(month, req.query.month)) });
    },
    async closePeriod(req: Request, res: Response) {
      res.status(201).json({ success: true, data: await invoices.closePeriod(userOf(res).id, parse(closePeriodSchema, req.body)) });
    },
    async summary(_req: Request, res: Response) {
      res.json({ success: true, data: await invoices.summary() });
    },
    async list(req: Request, res: Response) {
      const filter = req.query.month === undefined ? null : parse(month, req.query.month);
      res.json({ success: true, data: await invoices.list(ownerScope(res), filter) });
    },
    async detail(req: Request, res: Response) {
      res.json({ success: true, data: await invoices.detail(param(req), ownerScope(res)) });
    },
    async studentEvent(req: Request, res: Response) {
      await invoices.recordStudentEvent(param(req), userOf(res).id, parse(studentEventSchema, req.body).type);
      res.sendStatus(204);
    },
    async cash(req: Request, res: Response) {
      await invoices.recordCash(param(req), userOf(res).id);
      res.sendStatus(204);
    },
    async transactions(req: Request, res: Response) {
      const status = String(req.query.status ?? 'REVIEW');
      if (!['REVIEW', 'MATCHED', 'CLOSED'].includes(status)) throw new HttpError(400, 'INVALID_INPUT');
      res.json({ success: true, data: await invoices.transactions(status) });
    },
    async transactionEvents(req: Request, res: Response) {
      res.json({ success: true, data: await invoices.transactionEvents(param(req)) });
    },
    async match(req: Request, res: Response) {
      const { invoiceCode, note } = parse(matchSchema, req.body);
      await invoices.matchTransaction(param(req), userOf(res).id, invoiceCode, note);
      res.sendStatus(204);
    },
    async closeReview(req: Request, res: Response) {
      await invoices.closeTransaction(param(req), userOf(res).id, parse(closeReviewSchema, req.body).note);
      res.sendStatus(204);
    },
  };
}
