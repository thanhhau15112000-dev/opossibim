import type {
  BED_STATUSES,
  INVOICE_STATUSES,
  MAINTENANCE_STATUSES,
  REGISTRATION_STATUSES,
  STAY_STATUSES,
  USER_ROLES,
} from './constants.js';

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];
export type BedStatus = (typeof BED_STATUSES)[keyof typeof BED_STATUSES];
export type RegistrationStatus =
  (typeof REGISTRATION_STATUSES)[keyof typeof REGISTRATION_STATUSES];
export type StayStatus = (typeof STAY_STATUSES)[keyof typeof STAY_STATUSES];
export type InvoiceStatus =
  (typeof INVOICE_STATUSES)[keyof typeof INVOICE_STATUSES];
export type MaintenanceStatus =
  (typeof MAINTENANCE_STATUSES)[keyof typeof MAINTENANCE_STATUSES];

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  studentCode?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  studentCode: string;
  phone?: string;
  faculty?: string;
  className?: string;
}

export interface UpdateProfileRequest {
  fullName?: string;
  email?: string;
  phone?: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export interface HealthResponse {
  status: 'ok';
  service?: string;
  database?: 'connected' | 'disconnected';
  timestamp?: string;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  search?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
}

export interface DashboardSummary {
  totalBeds: number;
  availableBeds: number;
  occupiedBeds: number;
  maintenanceBeds: number;
  pendingRegistrations: number;
  openMaintenanceRequests: number;
  totalOutstandingDebt: number;
}
