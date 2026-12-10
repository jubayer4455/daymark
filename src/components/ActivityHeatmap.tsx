import React, { useMemo } from 'react';
import type { DailyAggregate } from '../lib/stats';
import { getHeatLevel } from '../lib/stats';
import { addDaysToKey, formatDateHeading, formatDuration, parseDateKey, toDateKey } from '../lib/time';

interface ActivityHeatmapProps {
  dailyMap: Map<string, DailyAggregate>;
  goalMinutes: number;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  weeks?: number;
}

const HEAT_VAR: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'var(--heat-0)',
  1: 'var(--heat-1)',
  2: 'var(--heat-2)',
  3: 'var(--heat-3)',
  4: 'var(--heat-4)'
};

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({
  dailyMap,
  goalMinutes,
  selectedDate,
  onSelectDate,
  weeks = 16
}) => {
  const todayKey = toDateKey();

  const columns = useMemo(() => {
    const today = parseDateKey(todayKey);
    const todayDow = today.getDay(); // 0 = Sun ... 6 = Sat
    const totalDays = (weeks - 1) * 7 + (todayDow + 1);
    const startKey = addDaysToKey(todayKey, -(totalDays - 1));

    const cols: { dateKey: string; totalSec: number; level: 0 | 1 | 2 | 3 | 4 }[][] = [];
    let currentCol: { dateKey: string; totalSec: number; level: 0 | 1 | 2 | 3 | 4 }[] = [];

    for (let i = 0; i < totalDays; i += 1) {
      const key = addDaysToKey(startKey, i);
      const agg = dailyMap.get(key);
      const totalSec = agg?.totalSec ?? 0;
      currentCol.push({
        dateKey: key,
        totalSec,
        level: getHeatLevel(totalSec, goalMinutes)
      });
      if (currentCol.length === 7 || i === totalDays - 1) {
        cols.push(currentCol);
        currentCol = [];
      }
    }
    return cols;
  }, [dailyMap, goalMinutes, todayKey, weeks]);

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text)]">Study Consistency</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Last {weeks} weeks — tap any day to inspect records
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="h-3 w-3 rounded-[3px] border border-black/10 dark:border-white/5"
              style={{ backgroundColor: HEAT_VAR[lvl] }}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5">
          {columns.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-1.5">
              {col.map((cell) => {
                const isSelected = cell.dateKey === selectedDate;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => onSelectDate(cell.dateKey)}
                    title={`${formatDateHeading(cell.dateKey, todayKey)}: ${formatDuration(cell.totalSec)}`}
                    aria-label={`${cell.dateKey}: ${formatDuration(cell.totalSec)}`}
                    className={`h-3.5 w-3.5 rounded-[3px] transition-transform hover:scale-110 focus:outline-none ${
                      isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)]' : ''
                    }`}
                    style={{ backgroundColor: HEAT_VAR[cell.level] }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
