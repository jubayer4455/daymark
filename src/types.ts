export type TimerMode = 'stopwatch' | 'pomodoro';
export type PomodoroPhase = 'focus' | 'short_break' | 'long_break';
export type SessionMode = TimerMode | 'manual';
export type AmbientSound = 'off' | 'brown' | 'rain';
export type ThemeMode = 'dark' | 'light';

export interface Subject {
  id: string;
  name: string;
  color: string;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface StudySession {
  id: string;
  dateKey: string; // Local YYYY-MM-DD
  subjectId: string;
  startTime: number; // Epoch ms
  endTime: number; // Epoch ms
  durationSec: number;
  mode: SessionMode;
  note: string;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface StudyTask {
  id: string;
  dateKey: string;
  subjectId: string | null;
  title: string;
  completed: boolean;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface UserSettings {
  dailyGoalMinutes: number;
  pomodoroFocusMin: number;
  pomodoroShortBreakMin: number;
  pomodoroLongBreakMin: number;
  theme: ThemeMode;
  ambientSound: AmbientSound;
  keepScreenAwake: boolean;
  targetExamTitle: string;
  targetExamDate: string;
  updatedAt: number;
}

export interface ActiveTimerState {
  status: 'idle' | 'running' | 'paused';
  mode: TimerMode;
  pomodoroPhase: PomodoroPhase;
  pomodoroCycle: number;
  subjectId: string;
  note: string;
  startedAtMs: number | null;
  accumulatedMs: number;
  targetDurationMs: number;
}

export interface DaymarkData {
  version: number;
  subjects: Subject[];
  sessions: StudySession[];
  tasks: StudyTask[];
  settings: UserSettings;
  activeTimer: ActiveTimerState;
  lastSyncedAt: number | null;
}
