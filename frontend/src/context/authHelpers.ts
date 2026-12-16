import { createContext, useContext } from 'react';
import { USER_ROLES, type AuthUser, type UserRole } from '@opossibim/shared';

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  failure: 'denied' | 'unavailable' | null;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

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
