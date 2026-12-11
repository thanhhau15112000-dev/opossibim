import type { ReactNode } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Badge } from './Badge';
import { Card } from './Card';
import './ui.css';

export type StatIconTone = 'blue' | 'indigo' | 'green' | 'amber';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  iconTone?: StatIconTone;
  trend?: {
    text: string;
    direction: 'up' | 'down';
  };
}

/**
 * KPI stat card matching the reference 4-column summary layout.
 */
export function StatCard({
  label,
  value,
  icon,
  iconTone = 'blue',
  trend,
}: StatCardProps) {
  return (
    <Card className="ui-stat-card">
      <div className="ui-stat-card__top">
        <span className={`ui-stat-card__icon ui-stat-card__icon--${iconTone}`}>
          {icon}
        </span>
        {trend && (
          <Badge tone={trend.direction === 'up' ? 'success' : 'danger'}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {trend.direction === 'up' ? (
                <TrendingUp size={12} />
              ) : (
                <TrendingDown size={12} />
              )}
              {trend.text}
            </span>
          </Badge>
        )}
      </div>
      <div className="ui-stat-card__meta">
        <span className="ui-stat-card__label">{label}</span>
        <span className="ui-stat-card__value tabular-nums">{value}</span>
      </div>
    </Card>
  );
}
