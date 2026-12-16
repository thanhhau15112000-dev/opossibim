import { createContext, useContext } from 'react';
import {
  USER_ROLES,
  type AuthUser,
  type LoginRequest,
  type RegisterRequest,
  type UserRole,
} from '@opossibim/shared';

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isOfflineDemo: boolean;
  login: (payload: LoginRequest) => Promise<AuthUser>;
  register: (payload: RegisterRequest) => Promise<AuthUser>;
  loginAsDemoRole: (role: UserRole) => AuthUser;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const DEMO_USERS: Record<UserRole, AuthUser> = {
  ADMIN: {
    id: 'demo-admin',
    email: 'admin@ktx.opossibim.edu.vn',
    fullName: 'Nguyễn Minh Quân',
    role: USER_ROLES.ADMIN,
    phone: '0901000001',
  },
  TECHNICIAN: {
    id: 'demo-tech',
    email: 'kythuat@ktx.opossibim.edu.vn',
    fullName: 'Trần Văn Kỹ Thuật',
    role: USER_ROLES.TECHNICIAN,
    phone: '0901000002',
  },
  STUDENT: {
    id: 'demo-student',
    email: 'sv01@ktx.opossibim.edu.vn',
    fullName: 'Lê Hoàng Nam',
    role: USER_ROLES.STUDENT,
    phone: '0912345001',
    studentCode: 'SV2026001',
  },
};

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case USER_ROLES.ADMIN:
      return '/admin/dashboard';
    case USER_ROLES.TECHNICIAN:
      return '/technician/maintenance';
    case USER_ROLES.STUDENT:
      return '/student/portal';
    default:
      return '/login';
  }
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
