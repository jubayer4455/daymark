import React, { useMemo, useState } from 'react';
import {
  Check,
  Eye,
  Flame,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Target,
  Volume2,
  VolumeX
} from 'lucide-react';
import { useDaymark } from '../../context/DaymarkContext';
import { daysUntilDate, formatClock, formatDuration } from '../../lib/time';
import type { StudySession } from '../../types';
import { ManualSessionModal } from '../ManualSessionModal';
import { SessionList } from '../SessionList';

export const TimerView: React.FC = () => {
  const {
    data,
    todayKey,
    elapsedMs,
    dailyMap,
    streaks,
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
    addSubject,
    addTask,
    toggleTask,
    updateSettings
  } = useDaymark();

  const [newSubjectOpen, setNewSubjectOpen] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [quickTask, setQuickTask] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const t = data.activeTimer;
  const activeSubjects = useMemo(() => data.subjects.filter((s) => !s.deletedAt), [data.subjects]);
  const todayAgg = dailyMap.get(todayKey);
  const todayLoggedSec = todayAgg?.totalSec ?? 0;
  const activeFocusRunningSec =
    t.mode === 'stopwatch' || t.pomodoroPhase === 'focus' ? Math.floor(elapsedMs / 1000) : 0;
  const todayTotalWithLiveSec = todayLoggedSec + activeFocusRunningSec;
  const goalSec = Math.max(60, data.settings.dailyGoalMinutes * 60);
  const goalPct = Math.min(100, Math.round((todayTotalWithLiveSec / goalSec) * 100));

  const todaySessions = useMemo(
    () =>
      data.sessions
        .filter((s) => !s.deletedAt && s.dateKey === todayKey)
        .sort((a, b) => b.startTime - a.startTime),
    [data.sessions, todayKey]
  );

  const todayTasks = useMemo(
    () => data.tasks.filter((tk) => !tk.deletedAt && tk.dateKey === todayKey),
    [data.tasks, todayKey]
  );

  const displaySeconds =
    t.mode === 'pomodoro'
      ? Math.max(0, Math.ceil((t.targetDurationMs - elapsedMs) / 1000))
      : Math.floor(elapsedMs / 1000);

  const progressRatio =
    t.mode === 'pomodoro'
      ? Math.min(1, elapsedMs / Math.max(1, t.targetDurationMs))
      : Math.min(1, todayTotalWithLiveSec / goalSec);

  const ringRadius = 110;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const handleFinish = () => {
    const saved = finishAndLogTimer();
    if (saved) {
      setSavedToast(`Saved ${formatDuration(saved.durationSec)}`);
      window.setTimeout(() => setSavedToast(null), 2600);
    }
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjectName.trim();
    if (!trimmed) return;
    const sub = addSubject(trimmed);
    setTimerSubject(sub.id);
    setNewSubjectName('');
    setNewSubjectOpen(false);
  };

  const handleQuickTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTask.trim()) return;
    addTask(quickTask, todayKey, t.subjectId);
    setQuickTask('');
  };

  const examDaysLeft = useMemo(
    () => daysUntilDate(data.settings.targetExamDate, todayKey),
    [data.settings.targetExamDate, todayKey]
  );

  const cycleAmbient = () => {
    const order = ['off', 'brown', 'rain'] as const;
    const next = order[(order.indexOf(data.settings.ambientSound) + 1) % order.length];
    updateSettings({ ambientSound: next });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.95fr]">
        {/* Primary Timer Card */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
              {(['stopwatch', 'pomodoro'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={t.status !== 'idle'}
                  onClick={() => setTimerMode(mode)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    t.mode === mode
                      ? 'bg-[var(--bg-elevated)] text-[var(--text)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {wakeLockSupported && (
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({ keepScreenAwake: !data.settings.keepScreenAwake })
                  }
                  title="Keep screen awake while timer is running"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                    data.settings.keepScreenAwake
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Awake</span>
                </button>
              )}
              <button
                type="button"
                onClick={cycleAmbient}
                title="Focus ambient sound"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {data.settings.ambientSound === 'off' ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                )}
                <span className="hidden capitalize sm:inline">
                  {data.settings.ambientSound === 'off' ? 'Sound' : data.settings.ambientSound}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setZenOpen(true)}
                title="Zen fullscreen focus mode"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Zen</span>
              </button>
            </div>
          </div>

          {t.mode === 'pomodoro' && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
              {(
                [
                  { id: 'focus', label: `Focus ${data.settings.pomodoroFocusMin}m` },
                  { id: 'short_break', label: `Short ${data.settings.pomodoroShortBreakMin}m` },
                  { id: 'long_break', label: `Long ${data.settings.pomodoroLongBreakMin}m` }
                ] as const
              ).map((phase) => (
                <button
                  key={phase.id}
                  type="button"
                  disabled={t.status !== 'idle'}
                  onClick={() => setPomodoroPhase(phase.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    t.pomodoroPhase === phase.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {phase.label}
                </button>
              ))}
            </div>
          )}

          {/* Subject Pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
            {activeSubjects.map((sub) => {
              const selected = sub.id === t.subjectId;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setTimerSubject(sub.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text)]'
                      : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: sub.color }}
                  />
                  {sub.name}
                </button>
              );
            })}

            {newSubjectOpen ? (
              <form onSubmit={handleAddSubject} className="inline-flex items-center gap-1">
                <input
                  type="text"
                  autoFocus
                  maxLength={24}
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="Subject name"
                  className="w-28 rounded-full border border-[var(--accent)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--text)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[var(--accent)] px-2.5 py-1 text-xs font-medium text-white"
                >
                  Add
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setNewSubjectOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--border-strong)] px-2.5 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <Plus className="h-3 w-3" /> Subject
              </button>
            )}
          </div>

          {/* Dial Centerpiece */}
          <div className="my-6 flex flex-col items-center justify-center">
            <div className="relative flex h-60 w-60 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 248 248" aria-hidden="true">
                <circle
                  cx="124"
                  cy="124"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="5"
                />
                <circle
                  cx="124"
                  cy="124"
                  r={ringRadius}
                  fill="none"
                  stroke={t.pomodoroPhase !== 'focus' && t.mode === 'pomodoro' ? 'var(--success)' : 'var(--accent)'}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-faint)]">
                  {t.status === 'running'
                    ? t.mode === 'pomodoro' && t.pomodoroPhase !== 'focus'
                      ? 'Break Time'
                      : 'Focusing'
                    : t.status === 'paused'
                      ? 'Paused'
                      : 'Ready'}
                </span>
                <div
                  data-testid="timer-display"
                  className="font-mono-num mt-1 text-4xl font-semibold tracking-tight text-[var(--text)] sm:text-[42px]"
                >
                  {formatClock(displaySeconds)}
                </div>
                <span className="mt-1.5 text-xs text-[var(--text-muted)]">
                  {t.mode === 'pomodoro'
                    ? `Cycle #${t.pomodoroCycle}`
                    : `${goalPct}% of daily goal`}
                </span>
              </div>
            </div>

            {/* Session Note */}
            <input
              type="text"
              maxLength={120}
              value={t.note}
              onChange={(e) => setTimerNote(e.target.value)}
              placeholder="What chapter or topic are you studying?"
              className="mt-2 w-full max-w-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-center text-xs text-[var(--text)] placeholder:text-[var(--text-faint)] focus:border-[var(--accent)] focus:outline-none"
            />

            {/* Main Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {t.status === 'running' ? (
                <button
                  type="button"
                  onClick={pauseTimer}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] hover:opacity-90"
                >
                  <Pause className="h-4 w-4" /> Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startTimer}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  <Play className="h-4 w-4" /> {t.status === 'paused' ? 'Resume' : 'Start Study'}
                </button>
              )}

              {elapsedMs >= 10000 && (t.mode === 'stopwatch' || t.pomodoroPhase === 'focus') && (
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--success)]/40 bg-[var(--success-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--success)] hover:opacity-90"
                >
                  <Check className="h-4 w-4" /> Finish &amp; Save
                </button>
              )}

              {t.status !== 'idle' && (
                <button
                  type="button"
                  onClick={resetTimer}
                  title="Discard / Reset timer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                >
                  <RotateCcw className="h-4 w-4" /> Reset
                </button>
              )}
            </div>

            {savedToast && (
              <p className="mt-3 text-xs font-medium text-[var(--success)]">{savedToast}</p>
            )}
            <p className="mt-3 hidden text-[11px] text-[var(--text-faint)] sm:block">
              Space Start/Pause • Z Zen • S Save
            </p>
          </div>
        </section>

        {/* Right Side Summary + Quick Tasks */}
        <div className="space-y-5">
          {/* Today Progress + Streak */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-faint)]">
                  Today&apos;s Total
                </p>
                <div className="font-mono-num mt-1 text-2xl font-semibold text-[var(--text)]">
                  {formatDuration(todayTotalWithLiveSec)}
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Goal: {formatDuration(goalSec)} ({goalPct}%)
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
                <Flame
                  className={`h-4 w-4 ${
                    streaks.current > 0 ? 'text-[var(--accent)]' : 'text-[var(--text-faint)]'
                  }`}
                />
                <span className="font-mono-num text-xs font-semibold text-[var(--text)]">
                  {streaks.current}d streak
                </span>
              </div>
            </div>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${goalPct}%`,
                  backgroundColor: goalPct >= 100 ? 'var(--success)' : 'var(--accent)'
                }}
              />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-[var(--text-faint)]" />
                {todaySessions.length} {todaySessions.length === 1 ? 'session' : 'sessions'} logged
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingSession(null);
                  setManualOpen(true);
                }}
                className="font-medium text-[var(--accent)] hover:underline"
              >
                + Log past study
              </button>
            </div>

            {examDaysLeft !== null && (
              <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                <span className="truncate text-[var(--text-muted)]">
                  {data.settings.targetExamTitle.trim() || 'Target Exam'}
                </span>
                <span className="font-mono-num shrink-0 font-semibold text-[var(--accent)]">
                  {examDaysLeft === 0
                    ? 'Today'
                    : examDaysLeft > 0
                      ? `in ${examDaysLeft} ${examDaysLeft === 1 ? 'day' : 'days'}`
                      : `${Math.abs(examDaysLeft)}d ago`}
                </span>
              </div>
            )}
          </div>

          {/* Today Checklist Quick Card */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text)]">Today&apos;s Study Plan</h3>
              <span className="font-mono-num text-xs text-[var(--text-muted)]">
                {todayTasks.filter((tk) => tk.completed).length}/{todayTasks.length}
              </span>
            </div>

            <form onSubmit={handleQuickTask} className="mb-3 flex gap-2">
              <input
                type="text"
                maxLength={100}
                value={quickTask}
                onChange={(e) => setQuickTask(e.target.value)}
                placeholder="Add topic to cover today..."
                className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--text-faint)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--border)]"
              >
                Add
              </button>
            </form>

            {todayTasks.length === 0 ? (
              <p className="py-3 text-center text-xs text-[var(--text-faint)]">
                Keep 2–3 focused goals for today.
              </p>
            ) : (
              <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {todayTasks.slice(0, 6).map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[var(--bg-subtle)]/50"
                  >
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTask(task.id)}
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                    />
                    <span
                      className={`min-w-0 flex-1 truncate text-xs ${
                        task.completed
                          ? 'text-[var(--text-faint)] line-through'
                          : 'text-[var(--text)]'
                      }`}
                    >
                      {task.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Today's Date-wise Sessions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text)]">
            Today&apos;s Log ({todayKey})
          </h3>
          <button
            type="button"
            onClick={() => {
              setEditingSession(null);
              setManualOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Manual Entry
          </button>
        </div>

        <SessionList
          sessions={todaySessions}
          onEdit={(ses) => {
            setEditingSession(ses);
            setManualOpen(true);
          }}
        />
      </section>

      {manualOpen && (
        <ManualSessionModal
          initialDateKey={todayKey}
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
