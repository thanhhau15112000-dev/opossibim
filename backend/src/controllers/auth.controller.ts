import type { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';

export const authController = {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.register(req.body);
      return sendSuccess(res, result, 'Đăng ký tài khoản thành công', 201);
    } catch (error) {
      return next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body);
      return sendSuccess(res, result, 'Đăng nhập thành công');
    } catch (error) {
      return next(error);
    }
  },

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(AppError.unauthorized());
      }
      const user = await authService.getMe(req.user.userId);
      return sendSuccess(res, user);
    } catch (error) {
      return next(error);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(AppError.unauthorized());
      }
      const updated = await authService.updateProfile(req.user.userId, req.body);
      return sendSuccess(res, updated, 'Cập nhật hồ sơ thành công');
    } catch (error) {
      return next(error);
    }
  },

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(AppError.unauthorized());
      }
      await authService.changePassword(req.user.userId, req.body);
      return sendSuccess(res, null, 'Đổi mật khẩu thành công');
    } catch (error) {
      return next(error);
    }
  },
};
