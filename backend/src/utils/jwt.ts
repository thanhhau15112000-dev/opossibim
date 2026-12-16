import jwt, { type SignOptions } from 'jsonwebtoken';
import type { UserRole } from '@opossibim/shared';
import { env } from '../config/env.js';

export interface JwtPayload {
  userId: string;
  role: UserRole;
  studentId?: string;
}

export function signAccessToken(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded === 'string' || !decoded || !('userId' in decoded)) {
    throw new Error('Invalid JWT payload');
  }
  return {
    userId: String(decoded.userId),
    role: decoded.role as UserRole,
    studentId: decoded.studentId ? String(decoded.studentId) : undefined,
  };
}
