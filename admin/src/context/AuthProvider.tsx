import { useState, type ReactNode } from 'react';
import { USER_ROLES, type AuthUser, type LoginRequest } from '@opossibim/shared';
import { ADMIN_TOKEN_STORAGE_KEY } from '../lib/apiClient.ts';
import { AuthContext } from './auth-context.ts';

const ADMIN_USER_STORAGE_KEY = 'opossibim_admin_user';

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(ADMIN_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<AuthUser | null>(readStoredUser);

  async function login(credentials: LoginRequest): Promise<void> {
    const email = credentials.email.trim();
    if (!email || !credentials.password) {
      throw new Error('Vui lòng nhập đầy đủ email và mật khẩu.');
    }

    const role = email.toLowerCase().includes('tech')
      ? USER_ROLES.TECHNICIAN
      : USER_ROLES.ADMIN;

    const sessionUser: AuthUser = {
      id: 'dev-session-user',
      email,
      fullName:
        role === USER_ROLES.TECHNICIAN ? 'Nhân viên kỹ thuật' : 'Ban quản lý KTX',
      role,
    };
    const sessionToken = 'dev-placeholder-token';

    localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, sessionToken);
    localStorage.setItem(ADMIN_USER_STORAGE_KEY, JSON.stringify(sessionUser));
    setToken(sessionToken);
    setUser(sessionUser);
  }

  function logout(): void {
    localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    localStorage.removeItem(ADMIN_USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
