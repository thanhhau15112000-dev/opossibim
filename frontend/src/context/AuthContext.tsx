import { useEffect, useState, type ReactNode } from 'react';
import { API_ENDPOINTS, type ApiResponse, type AuthUser } from '@opossibim/shared';
import { apiClient } from '../lib/api';
import { AuthContext } from './authHelpers';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<ApiResponse<AuthUser>>(API_ENDPOINTS.AUTH.ME, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted && data?.id) setUser(data);
      })
      .catch(() => { if (!controller.signal.aborted) setUser(null); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  function logout() {
    setUser(null);
    window.location.replace('/cdn-cgi/access/logout');
  }

  return <AuthContext.Provider value={{ user, isLoading, logout }}>{children}</AuthContext.Provider>;
}
