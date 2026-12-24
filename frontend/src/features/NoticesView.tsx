import { CheckCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, ConnectionErrorBanner, EmptyState, LoadingSkeleton } from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate } from '../lib/format';
import type { NotificationDto } from '../types/dorm';
import './features.css';

/** The signed-in user's inbox. The server writes each notification with the event that caused it. */
export function NoticesView({ onChanged }: { onChanged?: () => void }) {
  const { t } = useTranslation();
  const { data, failed, loading, reload } = useApiData<NotificationDto[]>('/api/notifications');
  const unread = (data ?? []).filter((n) => !n.readAt).length;

  const mark = async (path: string) => {
    try {
      await apiClient.patch(path, {});
      reload();
      onChanged?.();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  return (
    <>
      {failed && <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={reload} />}
      {unread > 0 && (
        <div className="section-head section-head--flush">
          <h2 className="section-title">{t('dorm.notices.unread', { count: unread })}</h2>
          <Button variant="outline" icon={<CheckCheck size={15} />} onClick={() => void mark('/api/notifications/read-all')}>
            {t('notices.markAllRead')}
          </Button>
        </div>
      )}
      {!data || data.length === 0 ? (
        <EmptyState title={t('dorm.notices.empty')} />
      ) : (
        <Card className="section-card">
          <div className="divided-list">
            {data.map((n) => (
              <div key={n.id} className="divided-list__item">
                <div className="stack-col">
                  <span className={n.readAt ? 'cell-sub' : 'cell-primary'}>
                    {t(`dorm.notificationType.${n.type}`, { detail: n.message, defaultValue: n.message })}
                  </span>
                  {n.note && <span className="notice-note">{t('dorm.notices.note', { note: n.note })}</span>}
                  <span className="cell-sub tabular-nums">{formatDate(n.createdAt)}</span>
                </div>
                {!n.readAt && (
                  <Button size="sm" variant="ghost" onClick={() => void mark(`/api/notifications/${n.id}/read`)}>
                    {t('notices.markRead')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
