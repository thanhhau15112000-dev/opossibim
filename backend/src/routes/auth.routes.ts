import { Router } from 'express';
import { z } from 'zod';
import { authController } from '../controllers/auth.controller.js';
import { authenticateJWT } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const phoneRegex = /^(0|\+84)[0-9]{9,10}$/;

const registerSchema = z.object({
  email: z.string().trim().email('Email không đúng định dạng'),
  password: z
    .string()
    .min(6, 'Mật khẩu phải có ít nhất 6 ký tự')
    .max(100, 'Mật khẩu tối đa 100 ký tự'),
  fullName: z
    .string()
    .trim()
    .min(2, 'Họ tên phải có ít nhất 2 ký tự')
    .max(120, 'Họ tên tối đa 120 ký tự'),
  studentCode: z
    .string()
    .trim()
    .min(4, 'Mã sinh viên phải có ít nhất 4 ký tự')
    .max(30, 'Mã sinh viên tối đa 30 ký tự'),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Số điện thoại Việt Nam không hợp lệ')
    .optional()
    .or(z.literal('')),
  faculty: z.string().trim().max(120).optional(),
  className: z.string().trim().max(60).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Email không đúng định dạng'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Họ tên phải có ít nhất 2 ký tự').max(120).optional(),
    email: z.string().trim().email('Email không đúng định dạng').optional(),
    phone: z
      .string()
      .trim()
      .regex(phoneRegex, 'Số điện thoại Việt Nam không hợp lệ')
      .optional()
      .or(z.literal('')),
  })
  .refine(
    (data) =>
      data.fullName !== undefined || data.email !== undefined || data.phone !== undefined,
    { message: 'Cần cung cấp ít nhất một trường để cập nhật' }
  );

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: z
    .string()
    .min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự')
    .max(100, 'Mật khẩu mới tối đa 100 ký tự'),
});

export const authRouter = Router();

authRouter.post('/register', validate({ body: registerSchema }), authController.register);
authRouter.post('/login', validate({ body: loginSchema }), authController.login);

authRouter.get('/me', authenticateJWT, authController.getMe);
authRouter.patch(
  '/profile',
  authenticateJWT,
  validate({ body: updateProfileSchema }),
  authController.updateProfile
);
authRouter.patch(
  '/change-password',
  authenticateJWT,
  validate({ body: changePasswordSchema }),
  authController.changePassword
);
