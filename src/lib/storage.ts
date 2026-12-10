import type { DaymarkData, StudySession, StudyTask, Subject, UserSettings } from '../types';
import { formatDuration, formatTimeShort } from './time';

export const STORAGE_KEY = 'daymark:v1';
export const CURRENT_VERSION = 1;

export const SUBJECT_COLORS = [
  '#D96B3B',
  '#4E9A6F',
  '#4B83B8',
  '#C89A3E',
  '#8C6BAE',
  '#B85C75'
];

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'sub_math', name: 'Mathematics', color: '#D96B3B', updatedAt: 1 },
  { id: 'sub_physics', name: 'Physics', color: '#4B83B8', updatedAt: 1 },
  { id: 'sub_coding', name: 'Programming', color: '#4E9A6F', updatedAt: 1 },
  { id: 'sub_english', name: 'Reading & Notes', color: '#C89A3E', updatedAt: 1 }
];

export const DEFAULT_SETTINGS: UserSettings = {
  dailyGoalMinutes: 240,
  pomodoroFocusMin: 25,
  pomodoroShortBreakMin: 5,
  pomodoroLongBreakMin: 15,
  theme: 'dark',
  ambientSound: 'off',
  keepScreenAwake: false,
  targetExamTitle: '',
  targetExamDate: '',
  updatedAt: 1
};

export function createDefaultData(): DaymarkData {
  return {
    version: CURRENT_VERSION,
    subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s })),
    sessions: [],
    tasks: [],
    settings: { ...DEFAULT_SETTINGS },
    activeTimer: {
      status: 'idle',
      mode: 'stopwatch',
      pomodoroPhase: 'focus',
      pomodoroCycle: 1,
      subjectId: DEFAULT_SUBJECTS[0].id,
      note: '',
      startedAtMs: null,
      accumulatedMs: 0,
      targetDurationMs: DEFAULT_SETTINGS.pomodoroFocusMin * 60 * 1000
    },
    lastSyncedAt: null
  };
}

export function loadLocalData(): DaymarkData {
  if (typeof window === 'undefined') return createDefaultData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultData();
    const parsed = JSON.parse(raw) as Partial<DaymarkData>;
    const defaults = createDefaultData();
    return {
      version: CURRENT_VERSION,
      subjects: Array.isArray(parsed.subjects) && parsed.subjects.length > 0
        ? parsed.subjects
        : defaults.subjects,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      activeTimer: { ...defaults.activeTimer, ...(parsed.activeTimer ?? {}) },
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null
    };
  } catch {
    return createDefaultData();
  }
}

export function saveLocalData(data: DaymarkData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function buildSessionsCsv(sessions: StudySession[], subjects: Subject[]): string {
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const lines = ['Date,Subject,Start,End,Duration,Seconds,Mode,Note'];

  const sorted = [...sessions]
    .filter((s) => !s.deletedAt)
    .sort((a, b) => b.startTime - a.startTime);

  for (const s of sorted) {
    const row = [
      s.dateKey,
      escapeCsv(subjectMap.get(s.subjectId) ?? 'General'),
      escapeCsv(formatTimeShort(s.startTime)),
      escapeCsv(formatTimeShort(s.endTime)),
      escapeCsv(formatDuration(s.durationSec)),
      String(s.durationSec),
      s.mode,
      escapeCsv(s.note)
    ];
    lines.push(row.join(','));
  }
  return lines.join('\n');
}

/** Merge two entity lists by latest updatedAt timestamp for safe offline/cloud sync. */
export function mergeByUpdatedAt<T extends { id: string; updatedAt: number }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of localItems) {
    map.set(item.id, item);
  }
  for (const remote of remoteItems) {
    const existing = map.get(remote.id);
    if (!existing || remote.updatedAt >= existing.updatedAt) {
      map.set(remote.id, remote);
    }
  }
  return Array.from(map.values());
}

export function validateImportedData(raw: unknown): Partial<Pick<DaymarkData, 'subjects' | 'sessions' | 'tasks' | 'settings'>> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.sessions)) return null;
  const validSessions: StudySession[] = obj.sessions.filter(
    (s): s is StudySession =>
      Boolean(s) &&
      typeof s === 'object' &&
      typeof (s as StudySession).id === 'string' &&
      typeof (s as StudySession).dateKey === 'string' &&
      typeof (s as StudySession).durationSec === 'number'
  );
  const validSubjects: Subject[] | undefined = Array.isArray(obj.subjects)
    ? obj.subjects.filter(
        (sub): sub is Subject =>
          Boolean(sub) && typeof (sub as Subject).id === 'string' && typeof (sub as Subject).name === 'string'
      )
    : undefined;
  const validTasks: StudyTask[] | undefined = Array.isArray(obj.tasks)
    ? obj.tasks.filter(
        (t): t is StudyTask =>
          Boolean(t) && typeof (t as StudyTask).id === 'string' && typeof (t as StudyTask).title === 'string'
      )
    : undefined;
  const validSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as UserSettings)
      : undefined;

  return {
    sessions: validSessions,
    subjects: validSubjects,
    tasks: validTasks,
    settings: validSettings
  };
}
