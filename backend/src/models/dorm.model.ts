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

/** Priority groups a Vietnamese dorm considers first; papers are checked when the student moves in. */
export const priorityGroups = ['NONE', 'POLICY', 'POOR', 'ETHNIC_REMOTE', 'ORPHAN_DISABLED'] as const;

export const createRegistrationSchema = z.object({
  buildingId: z.string().min(1).max(64),
  desiredRoomType: z.string().min(1).max(32),
  semester: z.string().min(1).max(32),
  priorityGroup: z.enum(priorityGroups),
  note: z.string().trim().max(300).optional().transform((v) => v || null),
  /** The student accepts the dorm rules; an application without it is not accepted. */
  agreeRules: z.literal(true),
});

export const approveRegistrationSchema = z.object({
  note: z.string().trim().max(300).optional().transform((v) => v || null),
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

// The bed code also orders bunks: the odd code of a pair is the lower bed.
export const updateBedSchema = z.object({ maintenance: z.boolean(), bedCode: z.string().trim().min(1).max(10).optional() });

export const rosterImportSchema = z.object({
  records: z.array(z.object({
    studentCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,20}$/),
    fullName: z.string().trim().min(2).max(120),
    gender: z.enum(['MALE', 'FEMALE']),
    faculty: z.string().trim().min(2).max(100),
    className: z.string().trim().max(40).optional().transform((v) => v || null),
    email: z.string().trim().email().max(120).optional().transform((v) => v || null),
    status: z.enum(['ACTIVE', 'GRADUATED', 'SUSPENDED']).default('ACTIVE'),
  })).min(1).max(500),
});

export const verifyStudentSchema = z.object({
  decision: z.enum(['VERIFIED', 'MISMATCH']),
  note: z.string().trim().max(300).optional().transform((v) => v || null),
});

export type StudentProfileInput = z.infer<typeof studentProfileSchema>;
export type RosterImportInput = z.infer<typeof rosterImportSchema>;
export type VerifyStudentInput = z.infer<typeof verifyStudentSchema>;
export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;
export type CheckInInput = z.infer<typeof checkInSchema>;
export type TransferInput = z.infer<typeof transferSchema>;

/** Notification types. The UI renders each from i18n; `message` carries only the detail (codes, reason). */
export type NotificationType =
  | 'REGISTRATION_APPROVED' | 'REGISTRATION_REJECTED' | 'CHECKED_IN' | 'TRANSFERRED' | 'INVOICE_ISSUED' | 'PAYMENT'
  | 'MAINTENANCE_STARTED' | 'MAINTENANCE_COMPLETED' | 'MAINTENANCE_CANCELLED'
  | 'STUDENT_VERIFIED' | 'STUDENT_MISMATCH';
