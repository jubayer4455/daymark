import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  Calendar,
  CheckSquare,
  Clock,
  Cloud,
  Download,
  Flame,
  Laptop,
  Moon,
  Smartphone,
  Sun
} from 'lucide-react';
import { useDaymark } from '../context/DaymarkContext';
import { APP_CONFIG, getDownloadLinks, isGitHubRepoConfigured } from '../lib/config';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface LandingProps {
  onLaunchApp: () => void;
}

const FEATURES = [
  {
    icon: Clock,
    title: 'Stopwatch & Pomodoro Timer',
    desc: 'Switch between free-run study timing and structured 25/5/15 Pomodoro blocks. Elapsed time tracks from timestamps so locking your phone never drops seconds.'
  },
  {
    icon: Calendar,
    title: 'Date-Wise Logs & Heatmap',
    desc: 'Every session saves automatically under its calendar date with subject, time range, and notes. Tap any day on the 16-week heatmap or monthly grid to review or add missed study.'
  },
  {
    icon: Flame,
    title: 'Daily Goals & Streaks',
    desc: 'Set a daily study target, watch live progress fill up as you focus, and build consecutive study streaks without noisy gamification.'
  },
  {
    icon: BarChart2,
    title: 'Weekly & Subject Analytics',
    desc: 'Inspect 7-day and 30-day hour charts against your daily goal line, plus exact subject-by-subject hour breakdowns and personal best days.'
  },
  {
    icon: CheckSquare,
    title: 'Daily Study Plan & Zen Mode',
    desc: 'Keep a simple list of chapters or problems for today, start any task straight into the timer, and switch to distraction-free Zen mode with optional ambient noise.'
  },
  {
    icon: Cloud,
    title: 'Offline-First + Optional Sync',
    desc: 'Works instantly with zero sign-up on your device, includes 1-click JSON & CSV export, and optionally syncs across phone and laptop via Supabase.'
  }
];

function detectClientPlatform(): 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  return /android/i.test(navigator.userAgent) ? 'android' : 'desktop';
}

export const Landing: React.FC<LandingProps> = ({ onLaunchApp }) => {
  const { data, updateSettings } = useDaymark();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [downloadHint, setDownloadHint] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'stopwatch' | 'pomodoro'>('stopwatch');

  const platform = detectClientPlatform();
  const links = getDownloadLinks();
  const repoReady = isGitHubRepoConfigured();

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const toggleTheme = () => {
    updateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const handleReleaseClick = (e: React.MouseEvent<HTMLAnchorElement>, kind: 'apk' | 'zip') => {
    if (repoReady) return;
    e.preventDefault();
    setDownloadHint(
      kind === 'apk'
        ? 'Push this repository to GitHub (GitHub Actions builds daymark-android.apk automatically) and set VITE_GITHUB_REPO in Vercel to enable the direct APK link.'
        : 'Push this repository to GitHub (GitHub Actions builds daymark-windows-portable.zip automatically) and set VITE_GITHUB_REPO in Vercel, or use "Install Web App" below right now.'
    );
  };

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      setDeferredPrompt(null);
      return;
    }
    onLaunchApp();
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Header */}
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="Daymark mark" className="h-7 w-7 rounded-lg" />
            <span className="text-sm font-semibold tracking-tight">{APP_CONFIG.appName}</span>
            <span className="font-mono-num rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]">
              v{APP_CONFIG.version}
            </span>
          </div>

          <nav className="flex items-center gap-3 sm:gap-5">
            <a
              href="#features"
              className="hidden text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] sm:inline"
            >
              Features
            </a>
            <a
              href="#download"
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Download
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {data.settings.theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              Open App <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-5 pb-16 pt-12 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[var(--accent)]">
              Study Timer &amp; Date-wise Logbook
            </p>
            <h1 className="font-serif-display mt-3 text-4xl leading-[1.08] tracking-tight text-[var(--text)] sm:text-5xl lg:text-[54px]">
              Keep an honest record of every hour you study.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              Start a clean focus timer, save every session by date and subject, and see your
              daily consistency build over weeks — available as an Android APK, portable PC app,
              and live web app.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLaunchApp}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                Launch Web App <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#download"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-3 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)]"
              >
                <Download className="h-4 w-4 text-[var(--text-muted)]" />
                {platform === 'android' ? 'Download APK' : 'Download for PC / Mobile'}
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--text-muted)]">
              <span>Works offline first</span>
              <span className="text-[var(--text-faint)]">•</span>
              <span>No forced sign-up</span>
              <span className="text-[var(--text-faint)]">•</span>
              <span>Optional Supabase sync</span>
            </div>
          </div>

          {/* Interactive Product Preview Card */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D96B3B]" />
                <span className="text-xs font-medium text-[var(--text)]">Today&apos;s Focus</span>
              </div>
              <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPreviewMode('stopwatch')}
                  className={`rounded px-2 py-0.5 ${
                    previewMode === 'stopwatch'
                      ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Stopwatch
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('pomodoro')}
                  className={`rounded px-2 py-0.5 ${
                    previewMode === 'pomodoro'
                      ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Pomodoro
                </button>
              </div>
            </div>

            <div className="my-5 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-faint)]">
                  Mathematics — Integration
                </div>
                <div className="font-mono-num mt-1 text-4xl font-semibold tracking-tight text-[var(--text)]">
                  {previewMode === 'stopwatch' ? '01:18:42' : '24:15'}
                </div>
              </div>
              <button
                type="button"
                onClick={onLaunchApp}
                className="rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:opacity-90"
              >
                Try Live
              </button>
            </div>

            {/* Sample Date-wise Log Preview */}
            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>Logged Today</span>
                <span className="font-mono-num font-semibold text-[var(--text)]">3h 15m / 4h</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div className="h-full w-[81%] rounded-full bg-[var(--accent)]" />
              </div>

              <div className="mt-3 space-y-1.5 pt-1 text-xs">
                {[
                  { sub: 'Physics', color: '#4B83B8', note: 'Thermodynamics Ch. 5', dur: '1h 20m' },
                  { sub: 'Programming', color: '#4E9A6F', note: 'Algorithms practice', dur: '1h 05m' },
                  { sub: 'Reading & Notes', color: '#C89A3E', note: 'Summary revision', dur: '50m' }
                ].map((row) => (
                  <div
                    key={row.sub}
                    className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="font-medium text-[var(--text)]">{row.sub}</span>
                      <span className="truncate text-[var(--text-faint)]">— {row.note}</span>
                    </div>
                    <span className="font-mono-num shrink-0 font-medium text-[var(--text)]">
                      {row.dur}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Breakdown */}
      <section id="features" className="border-t border-[var(--border)] bg-[var(--bg-elevated)]/40 py-16">
        <div className="mx-auto max-w-5xl px-5">
          <div className="max-w-xl">
            <h2 className="font-serif-display text-3xl text-[var(--text)] sm:text-4xl">
              Everything inside the app
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Built around daily study habits — fast to open, honest numbers, zero clutter.
            </p>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5"
                >
                  <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 text-[var(--accent)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold text-[var(--text)]">{feat.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Download Section */}
      <section id="download" className="border-t border-[var(--border)] py-16">
        <div className="mx-auto max-w-5xl px-5">
          <div className="max-w-xl">
            <h2 className="font-serif-display text-3xl text-[var(--text)] sm:text-4xl">
              Download for Mobile &amp; Laptop
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Install the native Android APK on your phone, extract the portable Windows zip on
              your laptop, or install directly from your browser.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {/* Android APK */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-5 ${
                platform === 'android'
                  ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 text-[var(--accent)]">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  {platform === 'android' && (
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                      Your Device
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-base font-semibold text-[var(--text)]">Android App</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Direct <code className="font-mono-num">.apk</code> package built automatically on
                  GitHub Releases. Opens straight into the study timer offline.
                </p>
              </div>

              <a
                href={links.androidApk}
                onClick={(e) => handleReleaseClick(e, 'apk')}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                <Download className="h-3.5 w-3.5" /> Download APK
              </a>
            </div>

            {/* Laptop / PC Portable ZIP */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-5 ${
                platform === 'desktop'
                  ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 text-[var(--accent)]">
                    <Laptop className="h-4 w-4" />
                  </div>
                  {platform === 'desktop' && (
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                      Your Device
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-base font-semibold text-[var(--text)]">
                  Laptop / PC (.zip)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Portable Windows <code className="font-mono-num">.zip</code> bundle — extract and
                  run <code className="font-mono-num">Daymark.exe</code> with zero installer needed.
                </p>
              </div>

              <div className="mt-6 space-y-2">
                <a
                  href={links.windowsZip}
                  onClick={(e) => handleReleaseClick(e, 'zip')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  <Download className="h-3.5 w-3.5" /> Download Windows .zip
                </a>
              </div>
            </div>

            {/* Instant Browser / PWA */}
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
              <div>
                <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 text-[var(--success)]">
                  <Clock className="h-4 w-4" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[var(--text)]">
                  Web &amp; Mac / Linux
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Run straight in your browser or install as a lightweight desktop window via Chrome
                  / Edge PWA with offline support.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleInstallPwa()}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg-subtle)]"
              >
                {deferredPrompt ? 'Install Web App' : 'Open Web App'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {downloadHint && (
            <div className="mt-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
              {downloadHint}
            </div>
          )}
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-[var(--border)] py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 text-xs text-[var(--text-faint)]">
          <span>Daymark — Study Timer &amp; Daily Log</span>
          {repoReady && (
            <a
              href={links.releasesPage}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-muted)]"
            >
              GitHub Releases
            </a>
          )}
        </div>
      </footer>
    </div>
  );
};
