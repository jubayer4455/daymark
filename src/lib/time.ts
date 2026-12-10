/** Format local Date as YYYY-MM-DD without timezone drift. */
export function toDateKey(input: Date | number = new Date()): string {
  const d = typeof input === 'number' ? new Date(input) : input;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parse YYYY-MM-DD into a local Date at midnight. */
export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDaysToKey(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

/** Format seconds into HH:MM:SS for active clock display. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Format seconds into human-readable duration (e.g., "2h 15m" or "42m" or "<1m"). */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s === 0) return '0m';
  if (s < 60) return `${s}s`;
  const totalMins = Math.floor(s / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatTimeShort(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

export function formatDateHeading(dateKey: string, todayKey = toDateKey()): string {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === addDaysToKey(todayKey, -1)) return 'Yesterday';
  return parseDateKey(dateKey).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export interface SplitDateChunk {
  dateKey: string;
  startTime: number;
  endTime: number;
  durationSec: number;
}

/** Split a study interval across local calendar midnights so daily totals stay exact. */
export function splitSessionRangeByDate(startTime: number, endTime: number): SplitDateChunk[] {
  if (endTime <= startTime) return [];
  const totalSec = Math.floor((endTime - startTime) / 1000);
  if (totalSec <= 0) return [];

  const chunks: SplitDateChunk[] = [];
  let cursor = startTime;
  let remainingSec = totalSec;

  while (cursor < endTime && remainingSec > 0) {
    const d = new Date(cursor);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
    const sliceEnd = Math.min(endTime, nextMidnight);
    const isLast = sliceEnd >= endTime;
    const sliceSec = isLast ? remainingSec : Math.min(remainingSec, Math.floor((sliceEnd - cursor) / 1000));

    if (sliceSec > 0) {
      chunks.push({
        dateKey: toDateKey(cursor),
        startTime: cursor,
        endTime: sliceEnd,
        durationSec: sliceSec
      });
      remainingSec -= sliceSec;
    }

    if (sliceEnd >= endTime) break;
    cursor = nextMidnight;
  }

  return chunks;
}

/** Whole local calendar days from todayKey until targetDateKey (0 = today, negative = past). */
export function daysUntilDate(targetDateKey: string, todayKey = toDateKey()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDateKey)) return null;
  const target = parseDateKey(targetDateKey);
  const today = parseDateKey(todayKey);
  return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}
