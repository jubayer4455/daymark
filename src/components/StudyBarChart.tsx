import React, { useState } from 'react';
import type { DailyAggregate } from '../lib/stats';
import { formatDateHeading, formatDuration, parseDateKey } from '../lib/time';

interface StudyBarChartProps {
  series: DailyAggregate[];
  goalMinutes: number;
  onSelectDate?: (dateKey: string) => void;
}

export const StudyBarChart: React.FC<StudyBarChartProps> = ({
  series,
  goalMinutes,
  onSelectDate
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const goalSec = Math.max(60, goalMinutes * 60);
  const maxDataSec = series.reduce((m, d) => Math.max(m, d.totalSec), 0);
  const yMaxSec = Math.max(goalSec * 1.15, maxDataSec * 1.1, 3600);

  const width = 680;
  const height = 210;
  const padLeft = 42;
  const padRight = 12;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const barStep = plotW / Math.max(1, series.length);
  const barWidth = Math.max(5, Math.min(28, barStep * 0.62));
  const goalY = padTop + plotH - (goalSec / yMaxSec) * plotH;

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;
  const maxHoursLabel = `${(yMaxSec / 3600).toFixed(1)}h`;
  const midHoursLabel = `${(yMaxSec / 7200).toFixed(1)}h`;

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text)]">
            Daily Focus ({series.length} days)
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {activePoint
              ? `${formatDateHeading(activePoint.dateKey)} — ${formatDuration(activePoint.totalSec)} (${activePoint.sessionCount} sessions)`
              : `Goal line: ${formatDuration(goalSec)} / day`}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" /> Logged
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 border-t border-dashed border-[var(--success)]" /> Daily Goal
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full select-none overflow-visible"
        role="img"
        aria-label="Daily study hours bar chart"
      >
        {/* Horizontal reference lines */}
        <line x1={padLeft} y1={padTop} x2={width - padRight} y2={padTop} stroke="var(--border)" strokeWidth="1" />
        <line
          x1={padLeft}
          y1={padTop + plotH / 2}
          x2={width - padRight}
          y2={padTop + plotH / 2}
          stroke="var(--border)"
          strokeWidth="1"
        />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          stroke="var(--border-strong)"
          strokeWidth="1"
        />

        {/* Y axis labels */}
        <text x={padLeft - 6} y={padTop + 4} textAnchor="end" fontSize="10" fill="var(--text-faint)">
          {maxHoursLabel}
        </text>
        <text x={padLeft - 6} y={padTop + plotH / 2 + 4} textAnchor="end" fontSize="10" fill="var(--text-faint)">
          {midHoursLabel}
        </text>
        <text x={padLeft - 6} y={padTop + plotH + 3} textAnchor="end" fontSize="10" fill="var(--text-faint)">
          0h
        </text>

        {/* Goal dashed line */}
        {goalY >= padTop && goalY <= padTop + plotH && (
          <line
            x1={padLeft}
            y1={goalY}
            x2={width - padRight}
            y2={goalY}
            stroke="var(--success)"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />
        )}

        {/* Bars */}
        {series.map((item, idx) => {
          const barH = item.totalSec > 0 ? Math.max(3, (item.totalSec / yMaxSec) * plotH) : 2;
          const x = padLeft + idx * barStep + (barStep - barWidth) / 2;
          const y = padTop + plotH - barH;
          const metGoal = item.totalSec >= goalSec;
          const isHovered = hoveredIdx === idx;
          const showLabel = series.length <= 10 || idx === 0 || idx === series.length - 1 || idx % 5 === 0;
          const d = parseDateKey(item.dateKey);
          const xLabel =
            series.length <= 7
              ? d.toLocaleDateString([], { weekday: 'short' })
              : `${d.getMonth() + 1}/${d.getDate()}`;

          return (
            <g
              key={item.dateKey}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectDate?.(item.dateKey)}
            >
              <rect
                x={padLeft + idx * barStep}
                y={padTop}
                width={barStep}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={Math.min(4, barWidth / 2)}
                fill={
                  item.totalSec === 0
                    ? 'var(--bg-subtle)'
                    : metGoal
                      ? 'var(--success)'
                      : 'var(--accent)'
                }
                opacity={hoveredIdx !== null && !isHovered ? 0.55 : 1}
              />
              {showLabel && (
                <text
                  x={x + barWidth / 2}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill={isHovered ? 'var(--text)' : 'var(--text-faint)'}
                >
                  {xLabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
