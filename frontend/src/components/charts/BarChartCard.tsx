import { useState, type ReactNode } from 'react';
import { Card } from '../ui';
import './charts.css';

export interface BarDatum {
  label: string;
  primary: number;
  secondary: number;
}

export interface BarChartCardProps {
  title: string;
  data: BarDatum[];
  primarySeriesLabel: string;
  secondarySeriesLabel: string;
  totalLabel: string;
  /** Exact value, for the tooltip and screen readers. */
  formatValue: (value: number) => string;
  /** Short value, for the axis. */
  formatTick: (value: number) => string;
  emptyText: string;
  summary?: ReactNode;
}

/** Smallest "round" number at or above the value, so the axis ticks read cleanly. */
function niceMax(value: number) {
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return ([1, 2, 4, 5, 10].find((step) => step * unit >= value) ?? 10) * unit;
}

/** Grouped two-series vertical bar chart with a tooltip on hover or keyboard focus. */
export function BarChartCard({
  title, data, primarySeriesLabel, secondarySeriesLabel, totalLabel, formatValue, formatTick, emptyText, summary,
}: BarChartCardProps) {
  const [active, setActive] = useState<number | null>(null);
  const maxVal = niceMax(Math.max(0, ...data.flatMap((d) => [d.primary, d.secondary])));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((share) => maxVal * share);
  // A zero stays flat; anything above it keeps a visible sliver.
  const height = (value: number) => (value > 0 ? `${Math.max(2, (value / maxVal) * 100)}%` : '0%');
  const series = [
    { key: 'primary', label: primarySeriesLabel },
    { key: 'secondary', label: secondarySeriesLabel },
  ] as const;

  return (
    <Card className="chart-card">
      <div className="chart-card__head">
        <div className="chart-card__title-group">
          <h2 className="chart-card__title">{title}</h2>
          <div className="chart-legend">
            {series.map((s) => (
              <span key={s.key} className="chart-legend__item">
                <span className={`chart-legend__dot chart-legend__dot--${s.key}`} />
                {s.label}
              </span>
            ))}
          </div>
        </div>
        {summary}
      </div>

      {data.length === 0 ? (
        <p className="cell-sub chart-card__empty">{emptyText}</p>
      ) : (
        <div className="chart-bar-wrap">
          <div className="chart-bar-grid">
            <div className="chart-bar-yaxis tabular-nums">
              {ticks.map((tick) => <span key={tick}>{formatTick(tick)}</span>)}
            </div>

            <div className="chart-bar-plot">
              <div className="chart-bar-lines">
                {ticks.map((tick) => <div key={tick} className="chart-bar-line" />)}
              </div>

              <div className="chart-bar-cols">
                {data.map((item, idx) => (
                  <div
                    key={item.label}
                    className="chart-bar-col"
                    tabIndex={0}
                    role="img"
                    aria-label={`${item.label}: ${series.map((s) => `${s.label} ${formatValue(item[s.key])}`).join(', ')}`}
                    onMouseEnter={() => setActive(idx)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(idx)}
                    onBlur={() => setActive(null)}
                  >
                    <div className="chart-bar-col__bg" />
                    <div className="chart-bar-pair">
                      {series.map((s) => (
                        <div
                          key={s.key}
                          className={`chart-bar-col__rect chart-bar-col__rect--${s.key}`}
                          style={{ height: height(item[s.key]) }}
                        />
                      ))}
                    </div>
                    <span className="chart-bar-col__label">{item.label}</span>
                    {active === idx && (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip__title">{item.label}</div>
                        {series.map((s) => (
                          <div key={s.key} className="chart-tooltip__row tabular-nums">
                            <span className="chart-tooltip__label">
                              <span className={`chart-legend__dot chart-legend__dot--${s.key}`} />
                              {s.label}
                            </span>
                            <strong>{formatValue(item[s.key])}</strong>
                          </div>
                        ))}
                        <div className="chart-tooltip__divider" />
                        <div className="chart-tooltip__row chart-tooltip__row--total tabular-nums">
                          <span>{totalLabel}</span>
                          <strong>{formatValue(item.primary + item.secondary)}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
