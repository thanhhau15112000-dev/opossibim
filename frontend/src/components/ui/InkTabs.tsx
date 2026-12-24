import { useLayoutEffect, useRef, type ReactNode } from 'react';
import './ui.css';

export interface InkTabOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Small count shown after the label, e.g. items waiting. */
  count?: number;
}

export interface InkTabsProps<T extends string> {
  options: InkTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

/** Tabs marked like the sidebar: an inverted copy of the row, clipped to the chosen tab, slides between tabs. */
export function InkTabs<T extends string>({ options, value, onChange, ariaLabel, className = '' }: InkTabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const ink = inkRef.current;
    if (!list || !ink) return;
    const place = () => {
      const current = list.querySelector<HTMLElement>('[aria-selected="true"]');
      ink.hidden = !current;
      if (!current) return;
      ink.style.setProperty('--ink-x', `${current.offsetLeft}px`);
      ink.style.setProperty('--ink-w', `${current.offsetWidth}px`);
    };
    place();
    const frame = requestAnimationFrame(() => { ink.dataset.ready = 'true'; });
    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [value, options]);

  const tabContent = (option: InkTabOption<T>) => (
    <>
      {option.label}
      {option.count ? <span className="ink-tabs__count">{option.count}</span> : null}
    </>
  );

  return (
    <div ref={listRef} role="tablist" aria-label={ariaLabel} className={`ink-tabs ${className}`.trim()}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          className="ink-tabs__tab"
          onClick={() => onChange(option.value)}
        >
          {tabContent(option)}
        </button>
      ))}
      <div ref={inkRef} className="ink-tabs__ink" aria-hidden="true" hidden>
        {options.map((option) => (
          <span key={option.value} className="ink-tabs__tab">{tabContent(option)}</span>
        ))}
      </div>
    </div>
  );
}
