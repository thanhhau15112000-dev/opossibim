import type { AttendanceStatus } from '../components/ui';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'classes'
  | 'tuition'
  | 'attendance'
  | 'notices'
  | 'settings';

export type StudentStatus = 'active' | 'paused' | 'inactive';
export type FeeStatus = 'paid' | 'pending' | 'overdue';
export type RequestStatus = 'pending' | 'approved';

export interface Student {
  id: string;
  code: string;
  name: string;
  className: string;
  major: string;
  year: string;
  status: StudentStatus;
  feeStatus: FeeStatus;
}

export type ClassFilter = 'all' | 'open' | 'full' | 'paused';

export interface ClassGroup {
  id: string;
  code: string;
  program: string;
  status: Exclude<ClassFilter, 'all'>;
  capacity: number;
  enrolled: number;
  representatives: string[];
}

export interface TuitionInvoice {
  id: string;
  invoiceCode: string;
  studentName: string;
  amount: string;
  dueDate: string;
  status: FeeStatus;
}

export interface AttendanceRecord {
  studentId: string;
  studentName: string;
  className: string;
  checkInTime: string;
  status: AttendanceStatus;
}

export interface NoticeItem {
  id: string;
  title: string;
  date: string;
  body: string;
  tags: string[];
  read: boolean;
}

export interface StudentRequest {
  id: string;
  studentName: string;
  meta: string;
  status: RequestStatus;
}
