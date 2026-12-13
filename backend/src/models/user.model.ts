import { UserRole } from '@prisma/client';
import { prisma } from '../config/prisma.js';

export const userWithStudentInclude = {
  studentProfile: true,
} as const;

export const userModel = {
  findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: userWithStudentInclude,
    });
  },

  findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      include: userWithStudentInclude,
    });
  },

  findStudentByCode(studentCode: string) {
    return prisma.student.findUnique({
      where: { studentCode: studentCode.trim().toUpperCase() },
    });
  },

  createStudentAccount(input: {
    email: string;
    passwordHash: string;
    fullName: string;
    phone?: string;
    studentCode: string;
    faculty?: string;
    className?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email.toLowerCase().trim(),
          passwordHash: input.passwordHash,
          fullName: input.fullName.trim(),
          phone: input.phone?.trim() || null,
          role: UserRole.STUDENT,
          studentProfile: {
            create: {
              studentCode: input.studentCode.trim().toUpperCase(),
              faculty: input.faculty?.trim() || null,
              className: input.className?.trim() || null,
            },
          },
        },
        include: userWithStudentInclude,
      });

      return user;
    });
  },

  updateProfile(
    userId: string,
    data: { fullName?: string; email?: string; phone?: string | null }
  ) {
    return prisma.user.update({
      where: { id: userId },
      data,
      include: userWithStudentInclude,
    });
  },

  updatePassword(userId: string, passwordHash: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  },
};
