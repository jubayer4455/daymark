import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  Calendar,
  CheckSquare,
  Clock,
  Cloud,
  Flame,
  Moon,
  Settings,
  Sun
} from 'lucide-react';
import { ZenOverlay } from '../components/ZenOverlay';
import { AnalyticsView } from '../components/views/AnalyticsView';
import { CalendarView } from '../components/views/CalendarView';
import { SettingsView } from '../components/views/SettingsView';
import { TasksView } from '../components/views/TasksView';
import { TimerView } from '../components/views/TimerView';
import { useDaymark } from '../context/DaymarkContext';
import { isPackagedAppEnvironment } from '../lib/config';
import { formatDuration } from '../lib/time';

export type WorkspaceTab = 'timer' | 'calendar' | 'analytics' | 'tasks' | 'settings';

interface WorkspaceProps {
  onOpenLanding?: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'timer', label: 'Timer', icon: Clock },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'analytics', label: 'Stats', icon: BarChart2 },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'settings', label: 'Settings', icon: Settings }
];

export const Workspace: React.FC<WorkspaceProps> = ({ onOpenLanding }) => {
  const {
    data,
    todayKey,
    elapsedMs,
    dailyMap,
    streaks,
    zenOpen,
    setZenOpen,
    startTimer,
    pauseTimer,
    finishAndLogTimer,
    updateSettings,
    cloudUser,
    supabaseEnabled
  } = useDaymark();
  const [tab, setTab] = useState<WorkspaceTab>('timer');

  const isPackaged = isPackagedAppEnvironment();
  const todayTotalSec = dailyMap.get(todayKey)?.totalSec ?? 0;
  const isRunning = data.activeTimer.status === 'running';

  // Desktop keyboard shortcuts (Space: Start/Pause, Z: Zen, S: Finish & Save)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      if (tab !== 'timer' && !zenOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isRunning) pauseTimer();
        else startTimer();
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        setZenOpen(!zenOpen);
      } else if ((e.key === 's' || e.key === 'S') && elapsedMs >= 10000) {
        e.preventDefault();
        finishAndLogTimer();
        if (zenOpen) setZenOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab, zenOpen, isRunning, elapsedMs, startTimer, pauseTimer, finishAndLogTimer, setZenOpen]);

  const toggleTheme = () => {
    updateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col md:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden w-56 shrink-0 flex-col justify-between border-r border-[var(--border)] bg-[var(--bg-elevated)]/60 p-4 md:flex">
          <div className="space-y-6">
            <div className="flex items-center justify-between px-2 pt-1">
              <div className="flex items-center gap-2.5">
                <img src="./icon.svg" alt="" className="h-7 w-7 rounded-lg" />
                <span className="text-sm font-semibold tracking-tight text-[var(--text)]">
                  Daymark
                </span>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
              >
                {data.settings.theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Today quick pill */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>Today</span>
                <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                  <Flame className="h-3 w-3" /> {streaks.current}d
                </span>
              </div>
              <div className="font-mono-num mt-0.5 text-base font-semibold text-[var(--text)]">
                {formatDuration(todayTotalSec)}
              </div>
            </div>

            <nav className="space-y-1" aria-label="App navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--bg-subtle)] text-[var(--text)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/50 hover:text-[var(--text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${active ? 'text-[var(--accent)]' : ''}`} />
                      {item.label}
                    </span>
                    {item.id === 'timer' && isRunning && (
                      <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="flex items-center gap-2 px-2 text-[11px] text-[var(--text-muted)]">
              <Cloud className="h-3.5 w-3.5 text-[var(--text-faint)]" />
              <span>
                {supabaseEnabled
                  ? cloudUser
                    ? 'Cloud sync ready'
                    : 'Not signed in'
                  : 'Offline local mode'}
              </span>
            </div>
            {!isPackaged && onOpenLanding && (
              <button
                type="button"
                onClick={onOpenLanding}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Site &amp; Downloads
              </button>
            )}
          </div>
        </aside>

        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)]/95 px-4 py-3 backdrop-blur-sm md:hidden">
          <div className="flex items-center gap-2">
            <img src="./icon.svg" alt="" className="h-6 w-6 rounded-md" />
            <span className="text-sm font-semibold text-[var(--text)]">Daymark</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono-num rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
              {formatDuration(todayTotalSec)}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-muted)]"
            >
              {data.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            {!isPackaged && onOpenLanding && (
              <button
                type="button"
                onClick={onOpenLanding}
                aria-label="Back to download page"
                className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-muted)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 px-4 pb-24 pt-5 sm:px-6 md:pb-8 md:pt-6">
          <div className="mx-auto max-w-4xl">
            {tab === 'timer' && <TimerView />}
            {tab === 'calendar' && <CalendarView />}
            {tab === 'analytics' && <AnalyticsView />}
            {tab === 'tasks' && <TasksView onJumpToTimer={() => setTab('timer')} />}
            {tab === 'settings' && <SettingsView />}
          </div>
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--bg-elevated)]/95 py-1.5 backdrop-blur-sm md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.id === 'timer' && isRunning && (
                  <span className="absolute right-4 top-1 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <ZenOverlay />
    </div>
  );
};
