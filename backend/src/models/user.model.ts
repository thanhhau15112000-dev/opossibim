export type UserRole = 'ADMIN' | 'TECHNICIAN' | 'STUDENT';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  active: number;
  studentCode: string | null;
}

export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string;
  avatar: string | null;
  trusted: boolean;
}
