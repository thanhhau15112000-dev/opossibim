import type { ReactNode } from 'react';
import './ui.css';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'indigo' | 'neutral';
export type BadgeVariant = 'pill' | 'chip' | 'text';

export interface BadgeProps {
  tone?: BadgeTone;
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

/**
 * Concise 1-2 word status badge or tag chip.
 */
export function Badge({
  tone = 'neutral',
  variant = 'pill',
  children,
  className = '',
}: BadgeProps) {
  return (
    <span className={`ui-badge ui-badge--${variant} ui-badge--${tone} ${className}`.trim()}>
      {children}
    </span>
  );
}
