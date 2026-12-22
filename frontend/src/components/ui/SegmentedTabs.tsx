import { InkTabs } from './InkTabs';

export interface SegmentedTabOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedTabsProps<T extends string> {
  options: SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Compact InkTabs for filters and short choices inside a page or form. */
export function SegmentedTabs<T extends string>(props: SegmentedTabsProps<T>) {
  return <InkTabs {...props} className="ink-tabs--compact" />;
}
