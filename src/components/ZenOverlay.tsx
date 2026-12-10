import React from 'react';
import { Check, Eye, Minimize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useDaymark } from '../context/DaymarkContext';
import { formatClock } from '../lib/time';

export const ZenOverlay: React.FC = () => {
  const {
    data,
    elapsedMs,
    zenOpen,
    setZenOpen,
    wakeLockSupported,
    startTimer,
    pauseTimer,
    finishAndLogTimer,
    updateSettings
  } = useDaymark();

  if (!zenOpen) return null;

  const t = data.activeTimer;
  const activeSubject = data.subjects.find((s) => s.id === t.subjectId);
  const displaySec =
    t.mode === 'pomodoro'
      ? Math.max(0, Math.ceil((t.targetDurationMs - elapsedMs) / 1000))
      : Math.floor(elapsedMs / 1000);

  const cycleAmbient = () => {
    const order = ['off', 'brown', 'rain'] as const;
    const next = order[(order.indexOf(data.settings.ambientSound) + 1) % order.length];
    updateSettings({ ambientSound: next });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0F0F0D] p-6 text-[#F2EFE9] sm:p-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-sm text-[#A19B8F]">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: activeSubject?.color ?? '#D96B3B' }}
          />
          <span>{activeSubject?.name ?? 'Study'}</span>
          {t.mode === 'pomodoro' && (
            <span className="rounded-full border border-[#2C2C27] px-2 py-0.5 text-xs uppercase tracking-wider">
              {t.pomodoroPhase.replace('_', ' ')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {wakeLockSupported && (
            <button
              type="button"
              onClick={() => updateSettings({ keepScreenAwake: !data.settings.keepScreenAwake })}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${
                data.settings.keepScreenAwake
                  ? 'border-[#D96B3B] bg-[#D96B3B]/15 text-[#F2EFE9]'
                  : 'border-[#2C2C27] bg-[#1A1A17] text-[#A19B8F] hover:text-[#F2EFE9]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{data.settings.keepScreenAwake ? 'Awake On' : 'Keep Awake'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={cycleAmbient}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C2C27] bg-[#1A1A17] px-3 py-1.5 text-xs text-[#A19B8F] hover:text-[#F2EFE9]"
          >
            {data.settings.ambientSound === 'off' ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#D96B3B]" />
            )}
            <span className="capitalize">
              {data.settings.ambientSound === 'off' ? 'Sound Off' : `${data.settings.ambientSound} Noise`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setZenOpen(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C2C27] bg-[#1A1A17] px-3 py-1.5 text-xs text-[#A19B8F] hover:text-[#F2EFE9]"
          >
            <Minimize2 className="h-3.5 w-3.5" /> Exit Zen
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center text-center">
        <div className="font-mono-num text-6xl font-medium tracking-tight sm:text-8xl">
          {formatClock(displaySec)}
        </div>
        {t.note && (
          <p className="mt-4 max-w-md text-sm text-[#A19B8F]">{t.note}</p>
        )}

        <div className="mt-10 flex items-center gap-3">
          {t.status === 'running' ? (
            <button
              type="button"
              onClick={pauseTimer}
              className="inline-flex items-center gap-2 rounded-xl border border-[#3E3E37] bg-[#1F1F1B] px-6 py-3 text-sm font-semibold hover:bg-[#2A2A25]"
            >
              <Pause className="h-4 w-4" /> Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={startTimer}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D96B3B] px-7 py-3 text-sm font-semibold text-white hover:bg-[#E57A4B]"
            >
              <Play className="h-4 w-4" /> {t.status === 'paused' ? 'Resume' : 'Start Focus'}
            </button>
          )}
          {elapsedMs >= 10000 && (
            <button
              type="button"
              onClick={() => {
                finishAndLogTimer();
                setZenOpen(false);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-[#4E9A6F]/50 bg-[#4E9A6F]/15 px-5 py-3 text-sm font-medium text-[#7AD09D] hover:bg-[#4E9A6F]/25"
            >
              <Check className="h-4 w-4" /> Finish &amp; Save
            </button>
          )}
        </div>
      </div>

      <div className="text-center text-xs text-[#6D685E]">
        Timestamps stay accurate even if you lock your screen.
        <span className="hidden sm:inline"> • Space Start/Pause • S Save • Z Exit</span>
      </div>
    </div>
  );
};
