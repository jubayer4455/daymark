import type { StudySession, Subject } from '../types';
import { addDaysToKey, toDateKey } from './time';

export interface DailyAggregate {
  dateKey: string;
  totalSec: number;
  sessionCount: number;
}

export interface SubjectBreakdown {
  subjectId: string;
  name: string;
  color: string;
  totalSec: number;
  percent: number;
}

export interface StreakResult {
  current: number;
  longest: number;
  activeDays: number;
}

export function getActiveSessions(sessions: StudySession[]): StudySession[] {
  return sessions.filter((s) => !s.deletedAt && s.durationSec > 0);
}

/** Build a dateKey -> totalSeconds map in a single pass. */
export function buildDailyTotalsMap(sessions: StudySession[]): Map<string, DailyAggregate> {
  const map = new Map<string, DailyAggregate>();
  for (const s of sessions) {
    if (s.deletedAt || s.durationSec <= 0) continue;
    const prev = map.get(s.dateKey);
    if (prev) {
      prev.totalSec += s.durationSec;
      prev.sessionCount += 1;
    } else {
      map.set(s.dateKey, {
        dateKey: s.dateKey,
        totalSec: s.durationSec,
        sessionCount: 1
      });
    }
  }
  return map;
}

/** Calculate current and longest streaks (counting any day with >= 60s studied). */
export function calculateStreaks(
  dailyMap: Map<string, DailyAggregate>,
  todayKey = toDateKey(),
  minSecForDay = 60
): StreakResult {
  const qualifiedDays: string[] = [];
  for (const [key, agg] of dailyMap.entries()) {
    if (agg.totalSec >= minSecForDay) qualifiedDays.push(key);
  }
  if (qualifiedDays.length === 0) {
    return { current: 0, longest: 0, activeDays: 0 };
  }

  const daySet = new Set(qualifiedDays);

  // Current streak continues if today OR yesterday has study logged.
  let current = 0;
  let cursor = daySet.has(todayKey) ? todayKey : addDaysToKey(todayKey, -1);
  if (daySet.has(cursor)) {
    while (daySet.has(cursor)) {
      current += 1;
      cursor = addDaysToKey(cursor, -1);
    }
  }

  // Longest streak across all sorted dates.
  qualifiedDays.sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < qualifiedDays.length; i += 1) {
    if (addDaysToKey(qualifiedDays[i - 1], 1) === qualifiedDays[i]) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  return { current, longest, activeDays: qualifiedDays.length };
}

export function getLastNDaysSeries(
  dailyMap: Map<string, DailyAggregate>,
  days: number,
  todayKey = toDateKey()
): DailyAggregate[] {
  const out: DailyAggregate[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const key = addDaysToKey(todayKey, -i);
    const agg = dailyMap.get(key);
    out.push(agg ?? { dateKey: key, totalSec: 0, sessionCount: 0 });
  }
  return out;
}

export function getSubjectBreakdown(
  sessions: StudySession[],
  subjects: Subject[],
  fromDateKey?: string
): SubjectBreakdown[] {
  const subjectMap = new Map<string, Subject>();
  for (const sub of subjects) {
    subjectMap.set(sub.id, sub);
  }

  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const s of sessions) {
    if (s.deletedAt || s.durationSec <= 0) continue;
    if (fromDateKey && s.dateKey < fromDateKey) continue;
    totals.set(s.subjectId, (totals.get(s.subjectId) ?? 0) + s.durationSec);
    grandTotal += s.durationSec;
  }

  if (grandTotal === 0) return [];

  const list: SubjectBreakdown[] = [];
  for (const [subjectId, totalSec] of totals.entries()) {
    const sub = subjectMap.get(subjectId);
    list.push({
      subjectId,
      name: sub ? sub.name : 'General',
      color: sub ? sub.color : '#8E887D',
      totalSec,
      percent: Math.round((totalSec / grandTotal) * 100)
    });
  }

  return list.sort((a, b) => b.totalSec - a.totalSec);
}

export function getHeatLevel(totalSec: number, goalMinutes: number): 0 | 1 | 2 | 3 | 4 {
  if (totalSec <= 0) return 0;
  const goalSec = Math.max(60, goalMinutes * 60);
  const ratio = totalSec / goalSec;
  if (ratio < 0.25) return 1;
  if (ratio < 0.6) return 2;
  if (ratio < 1.0) return 3;
  return 4;
}
