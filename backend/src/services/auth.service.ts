import bcrypt from 'bcryptjs';
import type {
  AuthUser,
  ChangePasswordRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  UpdateProfileRequest,
  UserRole,
} from '@opossibim/shared';
import { userModel } from '../models/user.model.js';
import { AppError } from '../utils/appError.js';
import { signAccessToken } from '../utils/jwt.js';

type UserRecord = NonNullable<Awaited<ReturnType<typeof userModel.findById>>>;

function toAuthUser(record: UserRecord): AuthUser {
  return {
    id: record.id,
    email: record.email,
    fullName: record.fullName,
    role: record.role as UserRole,
    ...(record.phone ? { phone: record.phone } : {}),
    ...(record.studentProfile?.studentCode
      ? { studentCode: record.studentProfile.studentCode }
      : {}),
  };
}

export const authService = {
  async register(input: RegisterRequest): Promise<LoginResponse> {
    const normalizedEmail = input.email.toLowerCase().trim();
    const normalizedCode = input.studentCode.trim().toUpperCase();

    const [existingEmail, existingStudent] = await Promise.all([
      userModel.findByEmail(normalizedEmail),
      userModel.findStudentByCode(normalizedCode),
    ]);

    if (existingEmail) {
      throw AppError.conflict('Email này đã được sử dụng', {
        email: ['Email đã tồn tại trong hệ thống'],
      });
    }

    if (existingStudent) {
      throw AppError.conflict('Mã sinh viên này đã tồn tại', {
        studentCode: ['Mã sinh viên đã được đăng ký'],
      });
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const createdUser = await userModel.createStudentAccount({
      email: normalizedEmail,
      passwordHash,
      fullName: input.fullName,
      phone: input.phone,
      studentCode: normalizedCode,
      faculty: input.faculty,
      className: input.className,
    });

    const accessToken = signAccessToken({
      userId: createdUser.id,
      role: createdUser.role as UserRole,
      studentId: createdUser.studentProfile?.id,
    });

    return {
      accessToken,
      user: toAuthUser(createdUser),
    };
  },

  async login(input: LoginRequest): Promise<LoginResponse> {
    const user = await userModel.findByEmail(input.email);
    if (!user) {
      throw AppError.unauthorized('Email hoặc mật khẩu không chính xác');
    }

    if (!user.isActive) {
      throw AppError.forbidden('Tài khoản của bạn đã bị khóa, vui lòng liên hệ BQL KTX');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw AppError.unauthorized('Email hoặc mật khẩu không chính xác');
    }

    const accessToken = signAccessToken({
      userId: user.id,
      role: user.role as UserRole,
      studentId: user.studentProfile?.id,
    });

    return {
      accessToken,
      user: toAuthUser(user),
    };
  },

  async getMe(userId: string): Promise<AuthUser> {
    const user = await userModel.findById(userId);
    if (!user) {
      throw AppError.unauthorized('Tài khoản không tồn tại');
    }
    if (!user.isActive) {
      throw AppError.forbidden('Tài khoản của bạn đã bị khóa');
    }
    return toAuthUser(user);
  },

  async updateProfile(userId: string, input: UpdateProfileRequest): Promise<AuthUser> {
    const currentUser = await userModel.findById(userId);
    if (!currentUser) {
      throw AppError.notFound('Không tìm thấy tài khoản');
    }

    const updateData: { fullName?: string; email?: string; phone?: string | null } = {};

    if (input.fullName !== undefined) {
      updateData.fullName = input.fullName.trim();
    }

    if (input.phone !== undefined) {
      updateData.phone = input.phone.trim() || null;
    }

    if (input.email !== undefined) {
      const normalizedEmail = input.email.toLowerCase().trim();
      if (normalizedEmail !== currentUser.email) {
        const existing = await userModel.findByEmail(normalizedEmail);
        if (existing) {
          throw AppError.conflict('Email mới đã được sử dụng bởi tài khoản khác', {
            email: ['Email đã tồn tại'],
          });
        }
        updateData.email = normalizedEmail;
      }
    }

    const updated = await userModel.updateProfile(userId, updateData);
    return toAuthUser(updated);
  },

  async changePassword(userId: string, input: ChangePasswordRequest): Promise<void> {
    const user = await userModel.findById(userId);
    if (!user) {
      throw AppError.notFound('Không tìm thấy tài khoản');
    }

    const isCurrentValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      throw AppError.badRequest('Mật khẩu hiện tại không chính xác', {
        currentPassword: ['Mật khẩu hiện tại không đúng'],
      });
    }

    if (input.currentPassword === input.newPassword) {
      throw AppError.badRequest('Mật khẩu mới phải khác mật khẩu hiện tại', {
        newPassword: ['Mật khẩu mới không được trùng mật khẩu cũ'],
      });
    }

    const newHash = await bcrypt.hash(input.newPassword, 10);
    await userModel.updatePassword(userId, newHash);
  },
};
