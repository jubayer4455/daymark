import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useDaymark } from '../context/DaymarkContext';
import type { StudySession } from '../types';

interface ManualSessionModalProps {
  initialDateKey: string;
  editingSession?: StudySession | null;
  onClose: () => void;
}

export const ManualSessionModal: React.FC<ManualSessionModalProps> = ({
  initialDateKey,
  editingSession,
  onClose
}) => {
  const { data, addManualSession, updateSession } = useDaymark();
  const activeSubjects = data.subjects.filter((s) => !s.deletedAt);

  const initialMins = editingSession ? Math.max(1, Math.round(editingSession.durationSec / 60)) : 45;
  const [dateKey, setDateKey] = useState(editingSession?.dateKey ?? initialDateKey);
  const [subjectId, setSubjectId] = useState(
    editingSession?.subjectId ?? activeSubjects[0]?.id ?? 'sub_math'
  );
  const [hours, setHours] = useState(String(Math.floor(initialMins / 60)));
  const [minutes, setMinutes] = useState(String(initialMins % 60));
  const [note, setNote] = useState(editingSession?.note ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Number(hours) || 0);
    const m = Math.max(0, Number(minutes) || 0);
    const totalSec = Math.round((h * 60 + m) * 60);
    if (totalSec < 60) {
      setError('Enter at least 1 minute of study time.');
      return;
    }

    if (editingSession) {
      updateSession(editingSession.id, {
        dateKey,
        subjectId,
        durationSec: totalSec,
        note: note.trim()
      });
    } else {
      addManualSession({
        dateKey,
        subjectId,
        durationSec: totalSec,
        note: note.trim()
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-session-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="manual-session-title" className="text-base font-semibold text-[var(--text)]">
            {editingSession ? 'Edit Study Session' : 'Log Study Manually'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Date
            </label>
            <input
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              required
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Subject
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            >
              {activeSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
                Hours
              </label>
              <input
                type="number"
                min={0}
                max={24}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
                Minutes
              </label>
              <input
                type="number"
                min={0}
                max={59}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Session Note (optional)
            </label>
            <input
              type="text"
              maxLength={120}
              placeholder="e.g. Organic chemistry reactions, 20 problems"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              {editingSession ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
