import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  ActiveTimerState,
  DaymarkData,
  PomodoroPhase,
  StudySession,
  StudyTask,
  Subject,
  TimerMode,
  UserSettings
} from '../types';
import { focusAudio } from '../lib/audio';
import { isSupabaseConfigured } from '../lib/config';
import { buildDailyTotalsMap, calculateStreaks, type DailyAggregate, type StreakResult } from '../lib/stats';
import {
  loadLocalData,
  saveLocalData,
  SUBJECT_COLORS,
  validateImportedData
} from '../lib/storage';
import {
  getCurrentUser,
  signInWithEmail,
  signOutSupabase,
  signUpWithEmail,
  syncWithSupabase
} from '../lib/supabaseSync';
import { createId, formatClock, splitSessionRangeByDate, toDateKey } from '../lib/time';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

function sendStudyNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, icon: './icon-192.png' });
  } catch {
    // Ignore environments disallowing Notification constructor
  }
}

interface DaymarkContextValue {
  data: DaymarkData;
  todayKey: string;
  elapsedMs: number;
  dailyMap: Map<string, DailyAggregate>;
  streaks: StreakResult;
  zenOpen: boolean;
  setZenOpen: (open: boolean) => void;
  wakeLockSupported: boolean;
  // Timer actions
  setTimerMode: (mode: TimerMode) => void;
  setPomodoroPhase: (phase: PomodoroPhase) => void;
  setTimerSubject: (subjectId: string) => void;
  setTimerNote: (note: string) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  finishAndLogTimer: () => StudySession | null;
  // Sessions
  addManualSession: (input: {
    dateKey: string;
    subjectId: string;
    durationSec: number;
    note: string;
  }) => void;
  updateSession: (id: string, patch: Partial<Pick<StudySession, 'subjectId' | 'durationSec' | 'note' | 'dateKey'>>) => void;
  deleteSession: (id: string) => void;
  // Subjects
  addSubject: (name: string, color?: string) => Subject;
  updateSubject: (id: string, patch: Partial<Pick<Subject, 'name' | 'color'>>) => void;
  deleteSubject: (id: string) => void;
  // Tasks
  addTask: (title: string, dateKey: string, subjectId?: string | null) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  clearCompletedTasks: (dateKey: string) => void;
  startTaskInTimer: (task: StudyTask) => void;
  // Settings & Data
  updateSettings: (patch: Partial<UserSettings>) => void;
  importBackupJson: (jsonText: string) => { ok: boolean; message: string };
  // Supabase optional sync
  supabaseEnabled: boolean;
  cloudUser: User | null;
  syncing: boolean;
  syncError: string | null;
  cloudSignIn: (email: string, password: string) => Promise<string | null>;
  cloudSignUp: (email: string, password: string) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  cloudSignOut: () => Promise<void>;
  syncNow: () => Promise<string | null>;
}

const DaymarkContext = createContext<DaymarkContextValue | null>(null);

function getPhaseDurationMs(phase: PomodoroPhase, settings: UserSettings): number {
  if (phase === 'focus') return settings.pomodoroFocusMin * 60 * 1000;
  if (phase === 'short_break') return settings.pomodoroShortBreakMin * 60 * 1000;
  return settings.pomodoroLongBreakMin * 60 * 1000;
}

export function DaymarkProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<DaymarkData>(() => loadLocalData());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [zenOpen, setZenOpen] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const completedPhaseRef = useRef<boolean>(false);

  const supabaseEnabled = isSupabaseConfigured();
  const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const todayKey = toDateKey(nowMs);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  // Sync theme class on document root
  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', data.settings.theme === 'dark' ? '#121210' : '#F7F4EE');
    }
  }, [data.settings.theme]);

  // Persist locally on every state update
  useEffect(() => {
    saveLocalData(data);
  }, [data]);

  // Ambient sound control while timer is running (or off when paused/stopped)
  useEffect(() => {
    if (data.activeTimer.status === 'running' && data.settings.ambientSound !== 'off') {
      focusAudio.setAmbient(data.settings.ambientSound);
    } else {
      focusAudio.stopAmbient();
    }
    return () => {
      focusAudio.stopAmbient();
    };
  }, [data.activeTimer.status, data.settings.ambientSound]);

  // Check optional Supabase session once on mount and pull remote changes
  useEffect(() => {
    if (!supabaseEnabled) return;
    let mounted = true;
    void getCurrentUser().then(async (user) => {
      if (!mounted || !user) return;
      setCloudUser(user);
      setSyncing(true);
      const res = await syncWithSupabase(data);
      if (!mounted) return;
      setSyncing(false);
      if (res.error) {
        setSyncError(res.error);
      } else {
        setData(res.merged);
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabaseEnabled]);

  // Auto-sync in background 3s after local edits when signed in
  const syncMarker = useMemo(() => {
    let maxUpdated = data.settings.updatedAt;
    for (const s of data.subjects) if (s.updatedAt > maxUpdated) maxUpdated = s.updatedAt;
    for (const s of data.sessions) if (s.updatedAt > maxUpdated) maxUpdated = s.updatedAt;
    for (const t of data.tasks) if (t.updatedAt > maxUpdated) maxUpdated = t.updatedAt;
    return `${data.subjects.length}:${data.sessions.length}:${data.tasks.length}:${maxUpdated}`;
  }, [data.subjects, data.sessions, data.tasks, data.settings.updatedAt]);

  const lastSyncedMarkerRef = useRef<string | null>(null);

  useEffect(() => {
    if (!supabaseEnabled || !cloudUser) return;
    if (lastSyncedMarkerRef.current === null) {
      lastSyncedMarkerRef.current = syncMarker;
      return;
    }
    if (syncMarker === lastSyncedMarkerRef.current) return;

    const timer = window.setTimeout(() => {
      if (syncing) return;
      lastSyncedMarkerRef.current = syncMarker;
      setSyncing(true);
      void syncWithSupabase(data).then((res) => {
        setSyncing(false);
        if (res.error) {
          setSyncError(res.error);
        } else {
          setSyncError(null);
          setData(res.merged);
        }
      });
    }, 3000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncMarker, cloudUser, supabaseEnabled]);

  // Keep screen awake when enabled and timer is running
  useEffect(() => {
    if (!wakeLockSupported) return;
    const shouldHold = data.activeTimer.status === 'running' && data.settings.keepScreenAwake;

    const releaseLock = () => {
      const lock = wakeLockRef.current;
      wakeLockRef.current = null;
      if (lock) void lock.release().catch(() => {});
    };

    const requestLock = async () => {
      if (!shouldHold || wakeLockRef.current) return;
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        };
        if (nav.wakeLock) {
          wakeLockRef.current = await nav.wakeLock.request('screen');
        }
      } catch {
        // Wake Lock may be denied on low battery or unsupported webview
      }
    };

    if (shouldHold) {
      void requestLock();
    } else {
      releaseLock();
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && shouldHold) {
        wakeLockRef.current = null;
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      releaseLock();
    };
  }, [data.activeTimer.status, data.settings.keepScreenAwake, wakeLockSupported]);

  // Tick every 250ms while running; update every 60s when idle so todayKey stays fresh across midnight
  useEffect(() => {
    const isRunning = data.activeTimer.status === 'running';
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, isRunning ? 250 : 30000);
    return () => window.clearInterval(interval);
  }, [data.activeTimer.status]);

  const elapsedMs = useMemo(() => {
    const t = data.activeTimer;
    if (t.status === 'running' && t.startedAtMs !== null) {
      return t.accumulatedMs + Math.max(0, nowMs - t.startedAtMs);
    }
    return t.accumulatedMs;
  }, [data.activeTimer, nowMs]);

  // Live browser tab title while timer runs
  useEffect(() => {
    const t = data.activeTimer;
    if (t.status !== 'running') {
      document.title = 'Daymark — Study Timer & Daily Log';
      return;
    }
    const sec =
      t.mode === 'pomodoro'
        ? Math.max(0, Math.ceil((t.targetDurationMs - elapsedMs) / 1000))
        : Math.floor(elapsedMs / 1000);
    const subName =
      t.mode === 'pomodoro' && t.pomodoroPhase !== 'focus'
        ? 'Break'
        : data.subjects.find((s) => s.id === t.subjectId)?.name ?? 'Focus';
    document.title = `${formatClock(sec)} • ${subName} — Daymark`;
  }, [data.activeTimer, data.subjects, elapsedMs]);

  // Auto-complete Pomodoro phase when countdown hits 0
  useEffect(() => {
    const t = data.activeTimer;
    if (t.mode !== 'pomodoro' || t.status !== 'running') {
      completedPhaseRef.current = false;
      return;
    }
    if (elapsedMs < t.targetDurationMs || completedPhaseRef.current) return;
    completedPhaseRef.current = true;
    focusAudio.playChime();

    if (t.pomodoroPhase === 'focus') {
      sendStudyNotification('Focus block complete', 'Time for a short break — session logged.');
    } else {
      sendStudyNotification('Break finished', 'Ready to start your next focus block.');
    }

    setData((prev) => {
      const cur = prev.activeTimer;
      const now = Date.now();
      const startTime = now - cur.targetDurationMs;
      const chunks =
        cur.pomodoroPhase === 'focus' ? splitSessionRangeByDate(startTime, now) : [];
      const created: StudySession[] = chunks.map((c) => ({
        id: createId('ses'),
        dateKey: c.dateKey,
        subjectId: cur.subjectId,
        startTime: c.startTime,
        endTime: c.endTime,
        durationSec: c.durationSec,
        mode: 'pomodoro',
        note: cur.note.trim(),
        updatedAt: now
      }));
      const nextSessions = created.length > 0 ? [...created.reverse(), ...prev.sessions] : prev.sessions;

      let nextPhase: PomodoroPhase = 'focus';
      let nextCycle = cur.pomodoroCycle;
      if (cur.pomodoroPhase === 'focus') {
        nextPhase = cur.pomodoroCycle % 4 === 0 ? 'long_break' : 'short_break';
      } else {
        nextPhase = 'focus';
        nextCycle = cur.pomodoroCycle + 1;
      }

      return {
        ...prev,
        sessions: nextSessions,
        activeTimer: {
          ...cur,
          status: 'idle',
          pomodoroPhase: nextPhase,
          pomodoroCycle: nextCycle,
          startedAtMs: null,
          accumulatedMs: 0,
          targetDurationMs: getPhaseDurationMs(nextPhase, prev.settings)
        }
      };
    });
  }, [data.activeTimer, elapsedMs]);

  const dailyMap = useMemo(() => buildDailyTotalsMap(data.sessions), [data.sessions]);
  const streaks = useMemo(() => calculateStreaks(dailyMap, todayKey), [dailyMap, todayKey]);

  const patchTimer = useCallback((updater: (t: ActiveTimerState, s: UserSettings) => ActiveTimerState) => {
    setData((prev) => ({
      ...prev,
      activeTimer: updater(prev.activeTimer, prev.settings)
    }));
  }, []);

  const setTimerMode = useCallback(
    (mode: TimerMode) => {
      patchTimer((t, settings) => {
        if (t.status !== 'idle') return t;
        return {
          ...t,
          mode,
          pomodoroPhase: 'focus',
          accumulatedMs: 0,
          startedAtMs: null,
          targetDurationMs: getPhaseDurationMs('focus', settings)
        };
      });
    },
    [patchTimer]
  );

  const setPomodoroPhase = useCallback(
    (phase: PomodoroPhase) => {
      patchTimer((t, settings) => {
        if (t.status !== 'idle') return t;
        return {
          ...t,
          mode: 'pomodoro',
          pomodoroPhase: phase,
          accumulatedMs: 0,
          startedAtMs: null,
          targetDurationMs: getPhaseDurationMs(phase, settings)
        };
      });
    },
    [patchTimer]
  );

  const setTimerSubject = useCallback(
    (subjectId: string) => {
      patchTimer((t) => ({ ...t, subjectId }));
    },
    [patchTimer]
  );

  const setTimerNote = useCallback(
    (note: string) => {
      patchTimer((t) => ({ ...t, note }));
    },
    [patchTimer]
  );

  const startTimer = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    if (
      data.activeTimer.mode === 'pomodoro' &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      void Notification.requestPermission().catch(() => {});
    }
    patchTimer((t) => {
      if (t.status === 'running') return t;
      return {
        ...t,
        status: 'running',
        startedAtMs: now
      };
    });
  }, [data.activeTimer.mode, patchTimer]);

  const pauseTimer = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    patchTimer((t) => {
      if (t.status !== 'running' || t.startedAtMs === null) return t;
      return {
        ...t,
        status: 'paused',
        accumulatedMs: t.accumulatedMs + Math.max(0, now - t.startedAtMs),
        startedAtMs: null
      };
    });
  }, [patchTimer]);

  const resetTimer = useCallback(() => {
    patchTimer((t, settings) => ({
      ...t,
      status: 'idle',
      startedAtMs: null,
      accumulatedMs: 0,
      targetDurationMs: getPhaseDurationMs(t.pomodoroPhase, settings)
    }));
  }, [patchTimer]);

  const finishAndLogTimer = useCallback((): StudySession | null => {
    const now = Date.now();
    const cur = data.activeTimer;
    const totalMs =
      cur.status === 'running' && cur.startedAtMs !== null
        ? cur.accumulatedMs + Math.max(0, now - cur.startedAtMs)
        : cur.accumulatedMs;
    const durationSec = Math.floor(totalMs / 1000);

    if (durationSec < 10) {
      resetTimer();
      return null;
    }

    // If user is in Pomodoro break and finishes early, don't log break as study time
    if (cur.mode === 'pomodoro' && cur.pomodoroPhase !== 'focus') {
      resetTimer();
      return null;
    }

    const startTime = now - durationSec * 1000;
    const chunks = splitSessionRangeByDate(startTime, now);
    const created: StudySession[] = chunks.map((c) => ({
      id: createId('ses'),
      dateKey: c.dateKey,
      subjectId: cur.subjectId,
      startTime: c.startTime,
      endTime: c.endTime,
      durationSec: c.durationSec,
      mode: cur.mode,
      note: cur.note.trim(),
      updatedAt: now
    }));

    if (created.length === 0) {
      resetTimer();
      return null;
    }

    setData((prev) => ({
      ...prev,
      sessions: [...created.reverse(), ...prev.sessions],
      activeTimer: {
        ...prev.activeTimer,
        status: 'idle',
        startedAtMs: null,
        accumulatedMs: 0,
        note: '',
        targetDurationMs: getPhaseDurationMs(prev.activeTimer.pomodoroPhase, prev.settings)
      }
    }));

    return { ...created[0], durationSec };
  }, [data.activeTimer, resetTimer]);

  const addManualSession = useCallback(
    (input: { dateKey: string; subjectId: string; durationSec: number; note: string }) => {
      const now = Date.now();
      const dur = Math.max(60, Math.round(input.durationSec));
      const [y, m, d] = input.dateKey.split('-').map(Number);
      const endAnchor = new Date(y, (m || 1) - 1, d || 1, 20, 0, 0).getTime();
      const endTime = input.dateKey === toDateKey(now) ? now : endAnchor;
      const startTime = endTime - dur * 1000;

      const session: StudySession = {
        id: createId('ses'),
        dateKey: input.dateKey,
        subjectId: input.subjectId,
        startTime,
        endTime,
        durationSec: dur,
        mode: 'manual',
        note: input.note.trim(),
        updatedAt: now
      };

      setData((prev) => ({
        ...prev,
        sessions: [session, ...prev.sessions]
      }));
    },
    []
  );

  const updateSession = useCallback(
    (id: string, patch: Partial<Pick<StudySession, 'subjectId' | 'durationSec' | 'note' | 'dateKey'>>) => {
      const now = Date.now();
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: now } : s
        )
      }));
    },
    []
  );

  const deleteSession = useCallback((id: string) => {
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === id ? { ...s, deletedAt: now, updatedAt: now } : s
      )
    }));
  }, []);

  const addSubject = useCallback(
    (name: string, color?: string): Subject => {
      const now = Date.now();
      const activeCount = data.subjects.filter((s) => !s.deletedAt).length;
      const newSubject: Subject = {
        id: createId('sub'),
        name: name.trim(),
        color: color || SUBJECT_COLORS[activeCount % SUBJECT_COLORS.length],
        updatedAt: now
      };
      setData((prev) => ({
        ...prev,
        subjects: [...prev.subjects, newSubject]
      }));
      return newSubject;
    },
    [data.subjects]
  );

  const updateSubject = useCallback(
    (id: string, patch: Partial<Pick<Subject, 'name' | 'color'>>) => {
      const now = Date.now();
      setData((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: now } : s
        )
      }));
    },
    []
  );

  const deleteSubject = useCallback((id: string) => {
    const now = Date.now();
    setData((prev) => {
      const remaining = prev.subjects.filter((s) => !s.deletedAt && s.id !== id);
      if (remaining.length === 0) return prev;
      return {
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === id ? { ...s, deletedAt: now, updatedAt: now } : s
        ),
        activeTimer:
          prev.activeTimer.subjectId === id
            ? { ...prev.activeTimer, subjectId: remaining[0].id }
            : prev.activeTimer
      };
    });
  }, []);

  const addTask = useCallback((title: string, dateKey: string, subjectId: string | null = null) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const now = Date.now();
    const task: StudyTask = {
      id: createId('tsk'),
      dateKey,
      subjectId,
      title: trimmed,
      completed: false,
      updatedAt: now
    };
    setData((prev) => ({
      ...prev,
      tasks: [task, ...prev.tasks]
    }));
  }, []);

  const toggleTask = useCallback((id: string) => {
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, completed: !t.completed, updatedAt: now } : t
      )
    }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, deletedAt: now, updatedAt: now } : t
      )
    }));
  }, []);

  const clearCompletedTasks = useCallback((dateKey: string) => {
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.dateKey === dateKey && t.completed && !t.deletedAt
          ? { ...t, deletedAt: now, updatedAt: now }
          : t
      )
    }));
  }, []);

  const startTaskInTimer = useCallback((task: StudyTask) => {
    const now = Date.now();
    setNowMs(now);
    setData((prev) => ({
      ...prev,
      activeTimer: {
        ...prev.activeTimer,
        status: 'running',
        startedAtMs: now,
        accumulatedMs: 0,
        note: task.title,
        subjectId: task.subjectId || prev.activeTimer.subjectId
      }
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    const now = Date.now();
    setData((prev) => {
      const nextSettings = { ...prev.settings, ...patch, updatedAt: now };
      const nextTimer =
        prev.activeTimer.status === 'idle' && prev.activeTimer.mode === 'pomodoro'
          ? {
              ...prev.activeTimer,
              targetDurationMs: getPhaseDurationMs(prev.activeTimer.pomodoroPhase, nextSettings)
            }
          : prev.activeTimer;
      return {
        ...prev,
        settings: nextSettings,
        activeTimer: nextTimer
      };
    });
  }, []);

  const importBackupJson = useCallback((jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText);
      const valid = validateImportedData(parsed);
      if (!valid) {
        return { ok: false, message: 'Invalid Daymark backup file.' };
      }
      setData((prev) => ({
        ...prev,
        subjects: valid.subjects && valid.subjects.length > 0 ? valid.subjects : prev.subjects,
        sessions: valid.sessions ?? prev.sessions,
        tasks: valid.tasks ?? prev.tasks,
        settings: valid.settings ? { ...prev.settings, ...valid.settings } : prev.settings
      }));
      return {
        ok: true,
        message: `Imported ${valid.sessions?.length ?? 0} study sessions.`
      };
    } catch {
      return { ok: false, message: 'Could not parse JSON file.' };
    }
  }, []);

  const cloudSignIn = useCallback(async (email: string, password: string) => {
    setSyncError(null);
    const res = await signInWithEmail(email, password);
    if (res.user) {
      setCloudUser(res.user);
      setSyncing(true);
      const syncRes = await syncWithSupabase(data);
      setSyncing(false);
      if (syncRes.error) {
        setSyncError(syncRes.error);
      } else {
        setData(syncRes.merged);
      }
    }
    if (res.error) setSyncError(res.error);
    return res.error;
  }, [data]);

  const cloudSignUp = useCallback(async (email: string, password: string) => {
    setSyncError(null);
    const res = await signUpWithEmail(email, password);
    if (res.user && !res.needsConfirmation) {
      setCloudUser(res.user);
    }
    if (res.error) setSyncError(res.error);
    return { error: res.error, needsConfirmation: res.needsConfirmation };
  }, []);

  const cloudSignOut = useCallback(async () => {
    await signOutSupabase();
    setCloudUser(null);
    setSyncError(null);
  }, []);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    setSyncError(null);
    const res = await syncWithSupabase(data);
    setSyncing(false);
    if (res.error) {
      setSyncError(res.error);
      return res.error;
    }
    setData(res.merged);
    return null;
  }, [data]);

  const value = useMemo<DaymarkContextValue>(
    () => ({
      data,
      todayKey,
      elapsedMs,
      dailyMap,
      streaks,
      zenOpen,
      setZenOpen,
      wakeLockSupported,
      setTimerMode,
      setPomodoroPhase,
      setTimerSubject,
      setTimerNote,
      startTimer,
      pauseTimer,
      resetTimer,
      finishAndLogTimer,
      addManualSession,
      updateSession,
      deleteSession,
      addSubject,
      updateSubject,
      deleteSubject,
      addTask,
      toggleTask,
      deleteTask,
      clearCompletedTasks,
      startTaskInTimer,
      updateSettings,
      importBackupJson,
      supabaseEnabled,
      cloudUser,
      syncing,
      syncError,
      cloudSignIn,
      cloudSignUp,
      cloudSignOut,
      syncNow
    }),
    [
      data,
      todayKey,
      elapsedMs,
      dailyMap,
      streaks,
      zenOpen,
      wakeLockSupported,
      setTimerMode,
      setPomodoroPhase,
      setTimerSubject,
      setTimerNote,
      startTimer,
      pauseTimer,
      resetTimer,
      finishAndLogTimer,
      addManualSession,
      updateSession,
      deleteSession,
      addSubject,
      updateSubject,
      deleteSubject,
      addTask,
      toggleTask,
      deleteTask,
      clearCompletedTasks,
      startTaskInTimer,
      updateSettings,
      importBackupJson,
      supabaseEnabled,
      cloudUser,
      syncing,
      syncError,
      cloudSignIn,
      cloudSignUp,
      cloudSignOut,
      syncNow
    ]
  );

  return <DaymarkContext.Provider value={value}>{children}</DaymarkContext.Provider>;
}

export function useDaymark(): DaymarkContextValue {
  const ctx = useContext(DaymarkContext);
  if (!ctx) throw new Error('useDaymark must be used within DaymarkProvider');
  return ctx;
}
