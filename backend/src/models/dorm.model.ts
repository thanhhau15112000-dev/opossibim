import { z } from 'zod';

const phone = z.string().trim().regex(/^(0|\+84)[0-9 ]{8,12}$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const studentProfileSchema = z.object({
  studentCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,20}$/),
  gender: z.enum(['MALE', 'FEMALE']),
  faculty: z.string().trim().min(2).max(100),
  phone,
  emergencyName: z.string().trim().min(2).max(100),
  emergencyPhone: phone,
});

export const createRegistrationSchema = z.object({
  buildingId: z.string().min(1).max(64),
  desiredRoomType: z.string().min(1).max(32),
  semester: z.string().min(1).max(32),
});

export const rejectRegistrationSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const checkInSchema = z.object({
  registrationId: z.string().min(1).max(64),
  bedId: z.string().min(1).max(64),
  checkIn: isoDate.optional(),
});

export const transferSchema = z.object({
  bedId: z.string().min(1).max(64),
  reason: z.string().trim().min(3).max(500),
  transferDate: isoDate,
});

export const bedMaintenanceSchema = z.object({ maintenance: z.boolean() });

export type StudentProfileInput = z.infer<typeof studentProfileSchema>;
export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;
export type CheckInInput = z.infer<typeof checkInSchema>;
export type TransferInput = z.infer<typeof transferSchema>;

/** Notification types. The UI renders each from i18n; `message` carries only the detail (codes, reason). */
export type NotificationType = 'REGISTRATION_APPROVED' | 'REGISTRATION_REJECTED' | 'CHECKED_IN' | 'TRANSFERRED';
