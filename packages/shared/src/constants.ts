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
    ME: '/api/auth/me',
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
