import type { ReactNode } from 'react';
import './ui.css';

/**
 * Every variant sits in the same grid cell, so the box always takes the size of the
 * largest one and switching moves nothing around it. Only the active one is shown.
 */
export function Swap<T extends string>({ active, views }: { active: T; views: Record<T, ReactNode> }) {
  return (
    <span className="ui-swap">
      {(Object.keys(views) as T[]).map((key) => (
        <span key={key} className="ui-swap__view" data-active={key === active || undefined}>{views[key]}</span>
      ))}
    </span>
  );
}
