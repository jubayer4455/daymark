import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useDaymark } from '../../context/DaymarkContext';
import { getHeatLevel } from '../../lib/stats';
import { formatDateHeading, formatDuration, parseDateKey, toDateKey } from '../../lib/time';
import type { StudySession } from '../../types';
import { ActivityHeatmap } from '../ActivityHeatmap';
import { ManualSessionModal } from '../ManualSessionModal';
import { SessionList } from '../SessionList';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC = () => {
  const { data, todayKey, dailyMap } = useDaymark();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [cursorMonth, setCursorMonth] = useState(() => {
    const d = parseDateKey(todayKey);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [manualOpen, setManualOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);

  const monthDays = useMemo(() => {
    const year = cursorMonth.getFullYear();
    const month = cursorMonth.getMonth();
    const firstDayDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: ({ dateKey: string; dayNum: number; totalSec: number } | null)[] = [];
    for (let i = 0; i < firstDayDow; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = toDateKey(new Date(year, month, day));
      const agg = dailyMap.get(dateKey);
      cells.push({
        dateKey,
        dayNum: day,
        totalSec: agg?.totalSec ?? 0
      });
    }
    return cells;
  }, [cursorMonth, dailyMap]);

  const selectedSessions = useMemo(
    () =>
      data.sessions
        .filter((s) => !s.deletedAt && s.dateKey === selectedDate)
        .sort((a, b) => b.startTime - a.startTime),
    [data.sessions, selectedDate]
  );

  const selectedTotalSec = dailyMap.get(selectedDate)?.totalSec ?? 0;

  const shiftMonth = (delta: number) => {
    setCursorMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div className="space-y-5">
      <ActivityHeatmap
        dailyMap={dailyMap}
        goalMinutes={data.settings.dailyGoalMinutes}
        selectedDate={selectedDate}
        onSelectDate={(key) => {
          setSelectedDate(key);
          const d = parseDateKey(key);
          setCursorMonth(new Date(d.getFullYear(), d.getMonth(), 1));
        }}
      />

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Monthly Calendar Grid */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text)]">
              {cursorMonth.toLocaleDateString([], { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(todayKey);
                  const d = parseDateKey(todayKey);
                  setCursorMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                }}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[var(--text-faint)]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {monthDays.map((cell, idx) => {
              if (!cell) return <div key={`empty_${idx}`} className="h-14" />;
              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === todayKey;
              const lvl = getHeatLevel(cell.totalSec, data.settings.dailyGoalMinutes);
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className={`flex h-14 flex-col items-center justify-between rounded-lg border p-1.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : isToday
                        ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)]/70'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="w-full text-[11px] font-medium text-[var(--text)]">
                    {cell.dayNum}
                  </span>
                  {cell.totalSec > 0 ? (
                    <span
                      className="font-mono-num w-full truncate rounded px-1 py-0.5 text-center text-[10px] font-semibold"
                      style={{
                        backgroundColor: `var(--heat-${lvl})`,
                        color: lvl >= 3 ? '#FFFFFF' : 'var(--text)'
                      }}
                    >
                      {formatDuration(cell.totalSec)}
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--text-faint)]">—</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Breakdown */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
            <div>
              <p className="text-xs text-[var(--text-muted)]">{selectedDate}</p>
              <h3 className="text-base font-semibold text-[var(--text)]">
                {formatDateHeading(selectedDate, todayKey)}
              </h3>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="font-mono-num text-lg font-semibold text-[var(--text)]">
                  {formatDuration(selectedTotalSec)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {selectedSessions.length} {selectedSessions.length === 1 ? 'session' : 'sessions'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingSession(null);
                  setManualOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          <SessionList
            sessions={selectedSessions}
            emptyMessage={`No study logged on ${formatDateHeading(selectedDate, todayKey)}.`}
            onEdit={(ses) => {
              setEditingSession(ses);
              setManualOpen(true);
            }}
          />
        </section>
      </div>

      {manualOpen && (
        <ManualSessionModal
          initialDateKey={selectedDate}
          editingSession={editingSession}
          onClose={() => {
            setManualOpen(false);
            setEditingSession(null);
          }}
        />
      )}
    </div>
  );
};
