import type { NextFunction, Request, Response } from 'express';
import { USER_ROLES, type UserRole } from '@opossibim/shared';
import { AppError } from '../utils/appError.js';
import { verifyAccessToken, type JwtPayload } from '../utils/jwt.js';

/**
 * Edge Case #9: Xác thực JWT từ header Authorization: Bearer <token>.
 * Chặn và trả 401 nếu thiếu token, sai chữ ký hoặc hết hạn.
 */
export function authenticateJWT(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(AppError.unauthorized('Vui lòng đăng nhập để tiếp tục'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(AppError.unauthorized('Token xác thực không hợp lệ'));
    }

    const payload = verifyAccessToken(token);
    req.user = payload;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Edge Case #8: Kiểm tra Role theo ma trận RBAC.
 * Chặn và trả 403 Forbidden nếu tài khoản gọi API vượt quá quyền hạn.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(AppError.unauthorized());
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        AppError.forbidden('Tài khoản của bạn không có quyền truy cập chức năng này')
      );
    }

    return next();
  };
}

/**
 * Edge Case #8 (Ownership Check): Kiểm tra quyền sở hữu tài nguyên.
 * ADMIN được phép truy cập toàn bộ; các vai trò khác chỉ được thao tác dữ liệu của chính mình.
 */
export function assertOwnership(
  user: JwtPayload | undefined,
  ownerId: string,
  ownerType: 'userId' | 'studentId' = 'userId'
): void {
  if (!user) {
    throw AppError.unauthorized();
  }

  if (user.role === USER_ROLES.ADMIN) {
    return;
  }

  const actorId = ownerType === 'studentId' ? user.studentId : user.userId;
  if (!actorId || actorId !== ownerId) {
    throw AppError.forbidden('Bạn không có quyền truy cập tài nguyên của người khác');
  }
}

/**
 * Middleware Ownership Check dựa trên req.params[paramName] (cho các route kiểu /:studentId hoặc /:userId).
 */
export function requireOwnershipParam(
  paramName: string,
  ownerType: 'userId' | 'studentId' = 'userId'
) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      const targetId = String(req.params[paramName] ?? '');
      assertOwnership(req.user, targetId, ownerType);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
