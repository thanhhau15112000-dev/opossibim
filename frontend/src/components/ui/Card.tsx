import type { HTMLAttributes, ReactNode } from 'react';
import './ui.css';

export type CardAccent = 'success' | 'warning' | 'danger';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  accent?: CardAccent;
  children: ReactNode;
}

/**
 * Surface container with hairline border and optional left semantic accent.
 */
export function Card({ accent, className = '', children, ...props }: CardProps) {
  const accentClass = accent ? `ui-card--accent-${accent}` : '';
  return (
    <div className={`ui-card ${accentClass} ${className}`.trim()} {...props}>
      {children}
    </div>
  );
}
