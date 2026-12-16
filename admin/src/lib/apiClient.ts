import { createApiClient } from '@opossibim/shared';

export const ADMIN_TOKEN_STORAGE_KEY = 'opossibim_admin_token';

export const apiClient = createApiClient({
  getToken: () => localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY),
});
