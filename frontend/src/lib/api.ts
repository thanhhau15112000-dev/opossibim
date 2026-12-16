import { createApiClient } from '@opossibim/shared';

// Access sends its HttpOnly cookie on same-origin requests.
export const apiClient = createApiClient();
