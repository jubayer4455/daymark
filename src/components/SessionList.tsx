import React from 'react';
import { Edit2, Trash2 } from 'lucide-react';
import { useDaymark } from '../context/DaymarkContext';
import { formatDuration, formatTimeShort } from '../lib/time';
import type { StudySession } from '../types';

interface SessionListProps {
  sessions: StudySession[];
  emptyMessage?: string;
  onEdit: (session: StudySession) => void;
}

export const SessionList: React.FC<SessionListProps> = ({
  sessions,
  emptyMessage = 'No study sessions recorded for this day yet.',
  onEdit
}) => {
  const { data, deleteSession } = useDaymark();
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));

  if (sessions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]">
      {sessions.map((s) => {
        const subject = subjectMap.get(s.subjectId);
        return (
          <div
            key={s.id}
            className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-subtle)]/50"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: subject?.color ?? '#8E887D' }}
                />
                <span className="truncate text-sm font-medium text-[var(--text)]">
                  {subject?.name ?? 'General'}
                </span>
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                  {s.mode}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-4 text-xs text-[var(--text-muted)]">
                <span>
                  {formatTimeShort(s.startTime)} – {formatTimeShort(s.endTime)}
                </span>
                {s.note && (
                  <>
                    <span className="text-[var(--text-faint)]">•</span>
                    <span className="truncate text-[var(--text-muted)]">{s.note}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono-num text-sm font-semibold text-[var(--text)]">
                {formatDuration(s.durationSec)}
              </span>
              <button
                type="button"
                onClick={() => onEdit(s)}
                aria-label="Edit session"
                className="rounded-md p-1.5 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteSession(s.id)}
                aria-label="Delete session"
                className="rounded-md p-1.5 text-[var(--text-faint)] hover:bg-red-500/10 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
