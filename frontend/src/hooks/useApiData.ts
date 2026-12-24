import { useCallback, useEffect, useState } from 'react';
import { ApiError, type ApiResponse } from '@opossibim/shared';
import type { TFunction } from 'i18next';
import { apiClient } from '../lib/api';

interface ApiDataState<T> {
  data: T | null;
  failed: boolean;
  loaded: boolean;
}

/** Loads one API resource for a view. `reload()` refetches after a write; stale data stays on screen meanwhile. */
export function useApiData<T>(path: string | null) {
  const [state, setState] = useState<ApiDataState<T>>({ data: null, failed: false, loaded: false });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    apiClient
      .get<ApiResponse<T>>(path)
      .then((res) => !cancelled && setState({ data: res.data, failed: false, loaded: true }))
      .catch(() => !cancelled && setState((prev) => ({ ...prev, failed: true, loaded: true })));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: state.data, failed: state.failed, loading: !state.loaded, reload };
}

/** Turns an API error code into a translated message. */
export function apiErrorMessage(t: TFunction, error: unknown) {
  const code = error instanceof ApiError ? error.code : undefined;
  return code && t(`apiErrors.${code}`, { defaultValue: '' }) ? t(`apiErrors.${code}`) : t('apiErrors.GENERIC');
}
