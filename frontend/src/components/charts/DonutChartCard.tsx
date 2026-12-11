import { Card } from '../ui';
import './charts.css';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export interface DonutChartCardProps {
  title: string;
  centerValue: string;
  centerLabel: string;
  segments: DonutSegment[];
}

/**
 * SVG donut chart card with centered summary and bottom legend.
 */
export function DonutChartCard({
  title,
  centerValue,
  centerLabel,
  segments,
}: DonutChartCardProps) {
  const total = Math.max(1, segments.reduce((acc, s) => acc + s.value, 0));
  const radius = 62;
  const circumference = 2 * Math.PI * radius;

  const slices = segments.reduce<{ segment: DonutSegment; dash: number; offset: number }[]>(
    (acc, seg) => {
      const prevDash = acc.reduce((sum, item) => sum + item.dash, 0);
      const dash = (seg.value / total) * circumference;
      acc.push({ segment: seg, dash, offset: -prevDash });
      return acc;
    },
    [],
  );

  return (
    <Card className="chart-card">
      <h2 className="chart-card__title">{title}</h2>
      <div className="donut-wrap">
        <div className="donut-svg-box">
          <svg width="164" height="164" viewBox="0 0 164 164" aria-hidden="true">
            <circle
              cx="82"
              cy="82"
              r={radius}
              fill="none"
              stroke="var(--color-bg-subtle)"
              strokeWidth="18"
            />
            {slices.map(({ segment, dash, offset }) => (
              <circle
                key={segment.label}
                cx="82"
                cy="82"
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth="18"
                strokeDasharray={`${Math.max(0, dash - 4)} ${circumference}`}
                strokeDashoffset={offset}
                transform="rotate(-90 82 82)"
              />
            ))}
          </svg>
          <div className="donut-center">
            <span className="donut-center__pct tabular-nums">{centerValue}</span>
            <span className="donut-center__label">{centerLabel}</span>
          </div>
        </div>

        <div className="donut-legend">
          {segments.map((seg) => (
            <div key={seg.label} className="donut-legend__row">
              <span className="donut-legend__left">
                <span className="donut-legend__dot" style={{ background: seg.color }} />
                {seg.label}
              </span>
              <span className="donut-legend__val tabular-nums">{seg.value}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
