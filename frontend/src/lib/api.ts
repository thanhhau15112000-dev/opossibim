import { ApiError, createApiClient } from '@opossibim/shared';

const TOKEN_STORAGE_KEY = 'opossibim_access_token';
const USER_STORAGE_KEY = 'opossibim_auth_user';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage quota errors
  }
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getStoredUserRaw(): string | null {
  try {
    return localStorage.getItem(USER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredUserRaw(serialized: string): void {
  try {
    localStorage.setItem(USER_STORAGE_KEY, serialized);
  } catch {
    // ignore
  }
}

export const apiClient = createApiClient({
  baseUrl: '',
  getToken: getStoredToken,
});

export { ApiError };
