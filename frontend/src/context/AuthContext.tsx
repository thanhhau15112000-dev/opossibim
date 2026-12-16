import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  API_ENDPOINTS,
  type ApiResponse,
  type AuthUser,
  type LoginRequest,
  type LoginResponse,
  type RegisterRequest,
  type UserRole,
} from '@opossibim/shared';
import {
  ApiError,
  apiClient,
  clearStoredAuth,
  getStoredToken,
  getStoredUserRaw,
  setStoredToken,
  setStoredUserRaw,
} from '../lib/api';
import { AuthContext, DEMO_USERS, type AuthContextValue } from './authHelpers';

function hasLiveServerToken(): boolean {
  const token = getStoredToken();
  return Boolean(token && token !== 'demo-offline-token');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = getStoredUserRaw();
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(hasLiveServerToken);
  const [isOfflineDemo, setIsOfflineDemo] = useState<boolean>(
    () => getStoredToken() === 'demo-offline-token',
  );

  useEffect(() => {
    if (!hasLiveServerToken()) {
      return;
    }

    let cancelled = false;
    apiClient
      .get<ApiResponse<AuthUser>>(API_ENDPOINTS.AUTH.ME)
      .then((res) => {
        if (cancelled) return;
        setUser(res.data);
        setStoredUserRaw(JSON.stringify(res.data));
        setIsOfflineDemo(false);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          clearStoredAuth();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (payload: LoginRequest): Promise<AuthUser> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>(
      API_ENDPOINTS.AUTH.LOGIN,
      payload,
    );
    setStoredToken(res.data.accessToken);
    setStoredUserRaw(JSON.stringify(res.data.user));
    setUser(res.data.user);
    setIsOfflineDemo(false);
    return res.data.user;
  }, []);

  const register = useCallback(async (payload: RegisterRequest): Promise<AuthUser> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>(
      API_ENDPOINTS.AUTH.REGISTER,
      payload,
    );
    setStoredToken(res.data.accessToken);
    setStoredUserRaw(JSON.stringify(res.data.user));
    setUser(res.data.user);
    setIsOfflineDemo(false);
    return res.data.user;
  }, []);

  const loginAsDemoRole = useCallback((role: UserRole): AuthUser => {
    const demoUser = DEMO_USERS[role];
    setStoredToken('demo-offline-token');
    setStoredUserRaw(JSON.stringify(demoUser));
    setUser(demoUser);
    setIsOfflineDemo(true);
    return demoUser;
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setUser(null);
    setIsOfflineDemo(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isOfflineDemo,
      login,
      register,
      loginAsDemoRole,
      logout,
    }),
    [user, isLoading, isOfflineDemo, login, register, loginAsDemoRole, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
