import { useState } from 'react';
import { Card, Select } from '../ui';
import './charts.css';

export interface BarDatum {
  label: string;
  roomFee: number;
  utilityFee: number;
}

export interface BarChartCardProps {
  title: string;
  dataByPeriod: Record<string, BarDatum[]>;
  periodOptions: { value: string; label: string }[];
  periodAriaLabel?: string;
  unitLabel?: string;
  primarySeriesLabel?: string;
  secondarySeriesLabel?: string;
  totalLabel?: string;
}

/**
 * Interactive grouped dual-series vertical bar chart card (Room Fee vs Utilities) with hover tooltip.
 */
export function BarChartCard({
  title,
  dataByPeriod,
  periodOptions,
  periodAriaLabel,
  unitLabel = 'triệu đ',
  primarySeriesLabel = 'Phí phòng',
  secondarySeriesLabel = 'Điện nước',
  totalLabel = 'Tổng',
}: BarChartCardProps) {
  const [period, setPeriod] = useState(periodOptions[0]?.value ?? '');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const items = dataByPeriod[period] ?? [];
  const rawMax = Math.max(
    50,
    ...items.flatMap((d) => [d.roomFee, d.utilityFee]),
  );
  const step = rawMax <= 100 ? 25 : 50;
  const maxVal = Math.ceil(rawMax / step) * step;
  const ticks = [
    maxVal,
    Math.round(maxVal * 0.75),
    Math.round(maxVal * 0.5),
    Math.round(maxVal * 0.25),
    0,
  ];

  return (
    <Card className="chart-card">
      <div className="chart-card__head">
        <div className="chart-card__title-group">
          <h2 className="chart-card__title">{title}</h2>
          <div className="chart-legend" aria-label={title}>
            <span className="chart-legend__item">
              <span className="chart-legend__dot chart-legend__dot--primary" />
              {primarySeriesLabel}
            </span>
            <span className="chart-legend__item">
              <span className="chart-legend__dot chart-legend__dot--secondary" />
              {secondarySeriesLabel}
            </span>
          </div>
        </div>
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
                const roomPct = Math.max(6, Math.round((item.roomFee / maxVal) * 100));
                const utilPct = Math.max(6, Math.round((item.utilityFee / maxVal) * 100));
                const total = item.roomFee + item.utilityFee;

                return (
                  <div
                    key={item.label}
                    className="chart-bar-col"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <div className="chart-bar-col__bg" />
                    <div className="chart-bar-pair">
                      <div
                        className="chart-bar-col__rect chart-bar-col__rect--primary"
                        style={{ height: `${roomPct}%` }}
                      />
                      <div
                        className="chart-bar-col__rect chart-bar-col__rect--secondary"
                        style={{ height: `${utilPct}%` }}
                      />
                    </div>
                    <span className="chart-bar-col__label">{item.label}</span>
                    {hoveredIdx === idx && (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip__title">{item.label}</div>
                        <div className="chart-tooltip__row tabular-nums">
                          <span className="chart-tooltip__label">
                            <span className="chart-legend__dot chart-legend__dot--primary" />
                            {primarySeriesLabel}
                          </span>
                          <strong>
                            {item.roomFee} {unitLabel}
                          </strong>
                        </div>
                        <div className="chart-tooltip__row tabular-nums">
                          <span className="chart-tooltip__label">
                            <span className="chart-legend__dot chart-legend__dot--secondary" />
                            {secondarySeriesLabel}
                          </span>
                          <strong>
                            {item.utilityFee} {unitLabel}
                          </strong>
                        </div>
                        <div className="chart-tooltip__divider" />
                        <div className="chart-tooltip__row chart-tooltip__row--total tabular-nums">
                          <span>{totalLabel}</span>
                          <strong>
                            {total} {unitLabel}
                          </strong>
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
