import type { ReactNode } from 'react';
import { Inbox, RefreshCw, WifiOff } from 'lucide-react';
import { Button, Card } from './index';
import './ui.css';

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Card className="ui-state-card">
      <div className="ui-skeleton-stack" aria-busy="true" aria-live="polite">
        <div className="ui-skeleton ui-skeleton--title" />
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="ui-skeleton ui-skeleton--row" />
        ))}
      </div>
    </Card>
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Card className="ui-state-card ui-state-card--center">
      <span className="ui-state-icon" aria-hidden="true">
        <Inbox size={24} />
      </span>
      <h3 className="ui-state-title">{title}</h3>
      {description && <p className="ui-state-desc">{description}</p>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </Card>
  );
}

export interface ConnectionErrorBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ConnectionErrorBanner({
  title = 'Không thể kết nối máy chủ API',
  message,
  onRetry,
  retryLabel = 'Thử lại',
}: ConnectionErrorBannerProps) {
  return (
    <div className="ui-connection-banner" role="alert">
      <div className="ui-connection-banner__left">
        <span className="ui-connection-banner__icon" aria-hidden="true">
          <WifiOff size={18} />
        </span>
        <div className="stack-col">
          <strong className="ui-connection-banner__title">{title}</strong>
          <span className="ui-connection-banner__msg">{message}</span>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" icon={<RefreshCw size={14} />} onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
