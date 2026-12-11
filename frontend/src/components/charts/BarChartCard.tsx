import { useState } from 'react';
import { Card, Select } from '../ui';
import './charts.css';

export interface BarDatum {
  label: string;
  value: number;
}

export interface BarChartCardProps {
  title: string;
  dataByPeriod: Record<string, BarDatum[]>;
  periodOptions: { value: string; label: string }[];
  periodAriaLabel?: string;
  unitLabel?: string;
}

/**
 * Interactive vertical bar chart card with period switcher and hover tooltip.
 */
export function BarChartCard({
  title,
  dataByPeriod,
  periodOptions,
  periodAriaLabel,
  unitLabel = 'sinh viên',
}: BarChartCardProps) {
  const [period, setPeriod] = useState(periodOptions[0]?.value ?? '');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const items = dataByPeriod[period] ?? [];
  const rawMax = Math.max(100, ...items.map((d) => d.value));
  const maxVal = Math.ceil(rawMax / 100) * 100;
  const ticks = [maxVal, Math.round(maxVal * 0.75), Math.round(maxVal * 0.5), Math.round(maxVal * 0.25), 0];

  return (
    <Card className="chart-card">
      <div className="chart-card__head">
        <h2 className="chart-card__title">{title}</h2>
        <Select
          aria-label={periodAriaLabel}
          options={periodOptions}
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        />
      </div>

      <div className="chart-bar-wrap">
        <div className="chart-bar-grid">
          <div className="chart-bar-yaxis tabular-nums">
            {ticks.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>

          <div className="chart-bar-plot">
            <div className="chart-bar-lines">
              {ticks.map((t) => (
                <div key={t} className="chart-bar-line" />
              ))}
            </div>

            <div className="chart-bar-cols">
              {items.map((item, idx) => {
                const heightPct = Math.max(4, Math.round((item.value / maxVal) * 100));
                return (
                  <div
                    key={item.label}
                    className="chart-bar-col"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <div className="chart-bar-col__bg" />
                    <div
                      className="chart-bar-col__rect"
                      style={{ height: `calc(${heightPct}% - 24px)` }}
                    />
                    <span className="chart-bar-col__label">{item.label}</span>
                    {hoveredIdx === idx && (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip__title">{item.label}</div>
                        <div className="chart-tooltip__value tabular-nums">
                          {unitLabel} : {item.value}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
