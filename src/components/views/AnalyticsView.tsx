import React, { useMemo, useState } from 'react';
import { useDaymark } from '../../context/DaymarkContext';
import { getActiveSessions, getLastNDaysSeries, getSubjectBreakdown } from '../../lib/stats';
import { addDaysToKey, formatDateHeading, formatDuration } from '../../lib/time';
import { StudyBarChart } from '../StudyBarChart';

type RangeKey = '7d' | '30d' | 'all';

export const AnalyticsView: React.FC = () => {
  const { data, todayKey, dailyMap, streaks } = useDaymark();
  const [range, setRange] = useState<RangeKey>('7d');

  const activeSessions = useMemo(() => getActiveSessions(data.sessions), [data.sessions]);

  const fromDateKey = useMemo(() => {
    if (range === '7d') return addDaysToKey(todayKey, -6);
    if (range === '30d') return addDaysToKey(todayKey, -29);
    return undefined;
  }, [range, todayKey]);

  const chartSeries = useMemo(
    () => getLastNDaysSeries(dailyMap, range === '30d' ? 30 : 7, todayKey),
    [dailyMap, range, todayKey]
  );

  const summary = useMemo(() => {
    let totalSec = 0;
    const daysSeen = new Set<string>();
    for (const s of activeSessions) {
      if (fromDateKey && s.dateKey < fromDateKey) continue;
      totalSec += s.durationSec;
      daysSeen.add(s.dateKey);
    }

    const divisor =
      range === '7d' ? 7 : range === '30d' ? 30 : Math.max(1, daysSeen.size);
    const avgSec = Math.round(totalSec / divisor);

    let bestDayKey = '';
    let bestDaySec = 0;
    for (const [key, agg] of dailyMap.entries()) {
      if (fromDateKey && key < fromDateKey) continue;
      if (agg.totalSec > bestDaySec) {
        bestDaySec = agg.totalSec;
        bestDayKey = key;
      }
    }

    return { totalSec, avgSec, bestDayKey, bestDaySec };
  }, [activeSessions, dailyMap, fromDateKey, range]);

  const breakdown = useMemo(
    () => getSubjectBreakdown(activeSessions, data.subjects, fromDateKey),
    [activeSessions, data.subjects, fromDateKey]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">Study Analytics</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Track consistency, daily averages, and subject focus balance
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
          {(
            [
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'all', label: 'All Time' }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRange(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                range === item.id
                  ? 'bg-[var(--bg-subtle)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Crisp Metric Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
          <div className="text-xs text-[var(--text-muted)]">Total Focus</div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--text)]">
            {formatDuration(summary.totalSec)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
          <div className="text-xs text-[var(--text-muted)]">Daily Average</div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--text)]">
            {formatDuration(summary.avgSec)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
          <div className="text-xs text-[var(--text-muted)]">Current / Best Streak</div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--text)]">
            {streaks.current}d <span className="text-sm text-[var(--text-faint)]">/ {streaks.longest}d</span>
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
          <div className="text-xs text-[var(--text-muted)]">Best Day</div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--text)]">
            {summary.bestDaySec > 0 ? formatDuration(summary.bestDaySec) : '0m'}
          </div>
          {summary.bestDayKey && (
            <div className="mt-0.5 text-[11px] text-[var(--text-faint)]">
              {formatDateHeading(summary.bestDayKey, todayKey)}
            </div>
          )}
        </div>
      </div>

      <StudyBarChart series={chartSeries} goalMinutes={data.settings.dailyGoalMinutes} />

      {/* Subject Breakdown */}
      <section className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-[var(--text)]">Subject Breakdown</h3>
        {breakdown.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
            Complete or log a study session to see subject distribution.
          </p>
        ) : (
          <div className="mt-4 space-y-3.5">
            {breakdown.map((item) => (
              <div key={item.subjectId} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-[var(--text)]">{item.name}</span>
                  </div>
                  <div className="font-mono-num text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text)]">
                      {formatDuration(item.totalSec)}
                    </span>{' '}
                    ({item.percent}%)
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(3, item.percent)}%`,
                      backgroundColor: item.color
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
