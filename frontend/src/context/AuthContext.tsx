import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, API_ENDPOINTS, type ApiResponse, type AuthUser } from '@opossibim/shared';
import { apiClient } from '../lib/api';
import { AuthContext, type AuthContextValue } from './authHelpers';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [failure, setFailure] = useState<AuthContextValue['failure']>(null);
  const [isLoading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<ApiResponse<AuthUser>>(API_ENDPOINTS.AUTH.ME, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data?.id) setUser(data);
        else setFailure('unavailable');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) return;
        setFailure(error instanceof ApiError && error.status === 403 ? 'denied' : 'unavailable');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function logout() {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (response.status !== 204) throw new Error();
    } catch {
      setFailure('unavailable');
      setUser(null);
      return;
    }
    setUser(null);
    window.location.replace('/login');
  }

  return <AuthContext.Provider value={{ user, isLoading, failure, logout }}>{children}</AuthContext.Provider>;
}
