export const DEFAULT_PORTS = {
  API: 3001,
  CLIENT: 5173,
  ADMIN: 5174,
} as const;

export const USER_ROLES = {
  ADMIN: 'ADMIN',
  TECHNICIAN: 'TECHNICIAN',
  STUDENT: 'STUDENT',
} as const;

export const BED_STATUSES = {
  AVAILABLE: 'AVAILABLE',
  OCCUPIED: 'OCCUPIED',
  MAINTENANCE: 'MAINTENANCE',
} as const;

export const REGISTRATION_STATUSES = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;

export const STAY_STATUSES = {
  ACTIVE: 'ACTIVE',
  TRANSFERRED: 'TRANSFERRED',
  COMPLETED: 'COMPLETED',
} as const;

export const INVOICE_STATUSES = {
  UNPAID: 'UNPAID',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
} as const;

export const MAINTENANCE_STATUSES = {
  NEW: 'NEW',
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
} as const;

export const API_ENDPOINTS = {
  HEALTH: '/api/health',
  AUTH: {
    LOGIN: '/api/auth/login',
    REGISTER: '/api/auth/register',
    ME: '/api/auth/me',
    PROFILE: '/api/auth/profile',
    CHANGE_PASSWORD: '/api/auth/change-password',
  },
  STUDENTS: '/api/students',
  BUILDINGS: '/api/buildings',
  ROOMS: '/api/rooms',
  BEDS: '/api/beds',
  REGISTRATIONS: '/api/registrations',
  STAYS: '/api/stays',
  INVOICES: '/api/invoices',
  MAINTENANCE: '/api/maintenance',
  NOTIFICATIONS: '/api/notifications',
  DASHBOARD_SUMMARY: '/api/dashboard/summary',
} as const;
