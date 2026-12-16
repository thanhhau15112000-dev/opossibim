import { Router } from 'express';
import { RoomType } from '@prisma/client';
import { USER_ROLES } from '@opossibim/shared';
import { z } from 'zod';
import { roomController } from '../controllers/room.controller.js';
import { authenticateJWT, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const createRoomSchema = z.object({
  buildingCode: z.string().trim().min(1, 'Vui lòng chọn tòa nhà'),
  roomCode: z.string().trim().min(2, 'Mã phòng tối thiểu 2 ký tự').max(20),
  floor: z.coerce.number().int().min(1).max(20).default(1),
  roomType: z.nativeEnum(RoomType).default(RoomType.STANDARD_4),
  capacity: z.coerce.number().int().min(1).max(12).default(4),
  monthlyPrice: z.coerce.number().min(0).default(800000),
});

export const roomRouter = Router();

// Đọc danh sách phòng mẫu (mọi tài khoản đã đăng nhập đều xem được)
roomRouter.get('/', authenticateJWT, roomController.list);

// Tạo phòng mới (chỉ Ban quản lý ADMIN — dùng kiểm chứng RBAC 403)
roomRouter.post(
  '/',
  authenticateJWT,
  requireRole(USER_ROLES.ADMIN),
  validate({ body: createRoomSchema }),
  roomController.create
);
