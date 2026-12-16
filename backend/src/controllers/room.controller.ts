import type { NextFunction, Request, Response } from 'express';
import type { RoomStatus } from '@prisma/client';
import { roomService } from '../services/room.service.js';
import { sendSuccess } from '../utils/response.js';

export const roomController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const buildingId =
        typeof req.query.buildingId === 'string' ? req.query.buildingId : undefined;
      const status =
        typeof req.query.status === 'string'
          ? (req.query.status as RoomStatus)
          : undefined;

      const rooms = await roomService.listRooms({ buildingId, status });
      return sendSuccess(res, rooms);
    } catch (error) {
      return next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await roomService.createRoom(req.body);
      return sendSuccess(res, created, 'Tạo phòng mới thành công', 201);
    } catch (error) {
      return next(error);
    }
  },
};
