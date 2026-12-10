import { describe, expect, it } from 'vitest';
import { buildDailyTotalsMap, calculateStreaks, getHeatLevel, getSubjectBreakdown } from '../stats';
import { daysUntilDate, formatClock, formatDuration, splitSessionRangeByDate, toDateKey } from '../time';
import type { StudySession, Subject } from '../../types';

describe('time utilities', () => {
  it('formats clock seconds cleanly', () => {
    expect(formatClock(0)).toBe('00:00:00');
    expect(formatClock(65)).toBe('00:01:05');
    expect(formatClock(3661)).toBe('01:01:01');
  });

  it('formats human duration cleanly', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(1500)).toBe('25m');
    expect(formatDuration(5400)).toBe('1h 30m');
  });

  it('formats local date keys consistently', () => {
    const d = new Date(2026, 11, 10, 14, 30, 0);
    expect(toDateKey(d)).toBe('2026-12-10');
  });

  it('splits midnight-crossing sessions accurately across dates', () => {
    const start = new Date(2026, 11, 10, 23, 30, 0).getTime();
    const end = new Date(2026, 11, 11, 0, 45, 0).getTime();
    const chunks = splitSessionRangeByDate(start, end);
    expect(chunks).toHaveLength(2);
    expect(chunks[0].dateKey).toBe('2026-12-10');
    expect(chunks[0].durationSec).toBe(1800);
    expect(chunks[1].dateKey).toBe('2026-12-11');
    expect(chunks[1].durationSec).toBe(2700);
  });

  it('computes calendar days until exam date', () => {
    expect(daysUntilDate('2026-12-10', '2026-12-10')).toBe(0);
    expect(daysUntilDate('2026-12-25', '2026-12-10')).toBe(15);
    expect(daysUntilDate('2026-12-08', '2026-12-10')).toBe(-2);
    expect(daysUntilDate('', '2026-12-10')).toBeNull();
  });
});

describe('study analytics & streaks', () => {
  const subjects: Subject[] = [
    { id: 'math', name: 'Math', color: '#D96B3B', updatedAt: 1 },
    { id: 'cs', name: 'CS', color: '#4E9A6F', updatedAt: 1 }
  ];

  const sessions: StudySession[] = [
    {
      id: '1',
      dateKey: '2026-12-08',
      subjectId: 'math',
      startTime: 1,
      endTime: 2,
      durationSec: 3600,
      mode: 'stopwatch',
      note: '',
      updatedAt: 1
    },
    {
      id: '2',
      dateKey: '2026-12-09',
      subjectId: 'cs',
      startTime: 3,
      endTime: 4,
      durationSec: 1800,
      mode: 'pomodoro',
      note: '',
      updatedAt: 1
    },
    {
      id: '3',
      dateKey: '2026-12-10',
      subjectId: 'math',
      startTime: 5,
      endTime: 6,
      durationSec: 1800,
      mode: 'manual',
      note: 'Review',
      updatedAt: 1
    }
  ];

  it('computes current and longest streaks accurately', () => {
    const map = buildDailyTotalsMap(sessions);
    const streaks = calculateStreaks(map, '2026-12-10');
    expect(streaks).toEqual({ current: 3, longest: 3, activeDays: 3 });
  });

  it('computes subject breakdown sorted by total duration', () => {
    const breakdown = getSubjectBreakdown(sessions, subjects);
    expect(breakdown[0].subjectId).toBe('math');
    expect(breakdown[0].totalSec).toBe(5400);
    expect(breakdown[0].percent).toBe(75);
    expect(breakdown[1].percent).toBe(25);
  });

  it('maps heat levels relative to daily goal', () => {
    expect(getHeatLevel(0, 240)).toBe(0);
    expect(getHeatLevel(1800, 240)).toBe(1);
    expect(getHeatLevel(14400, 240)).toBe(4);
  });
});
