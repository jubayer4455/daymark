import React, { useRef, useState } from 'react';
import { Check, Cloud, Download, Edit2, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { useDaymark } from '../../context/DaymarkContext';
import { buildSessionsCsv, SUBJECT_COLORS } from '../../lib/storage';

export const SettingsView: React.FC = () => {
  const {
    data,
    wakeLockSupported,
    updateSettings,
    addSubject,
    updateSubject,
    deleteSubject,
    importBackupJson,
    supabaseEnabled,
    cloudUser,
    syncing,
    syncError,
    cloudSignIn,
    cloudSignUp,
    cloudSignOut,
    syncNow
  } = useDaymark();

  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState(SUBJECT_COLORS[0]);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editSubName, setEditSubName] = useState('');
  const [editSubColor, setEditSubColor] = useState(SUBJECT_COLORS[0]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const activeSubjects = data.subjects.filter((s) => !s.deletedAt);

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    downloadBlob(
      JSON.stringify(data, null, 2),
      `daymark-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
  };

  const handleExportCsv = () => {
    const csv = buildSessionsCsv(data.sessions, data.subjects);
    downloadBlob(
      csv,
      `daymark-sessions-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv'
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    setStatusMsg(res.message);
    e.target.value = '';
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    addSubject(newSubName, newSubColor);
    setNewSubName('');
  };

  const handleSaveSubjectEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubId || !editSubName.trim()) return;
    updateSubject(editingSubId, { name: editSubName.trim(), color: editSubColor });
    setEditingSubId(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    if (authMode === 'signin') {
      const err = await cloudSignIn(email, password);
      if (!err) setAuthMsg('Signed in and synced.');
    } else {
      const res = await cloudSignUp(email, password);
      if (!res.error) {
        setAuthMsg(
          res.needsConfirmation
            ? 'Check your email to confirm your account, then sign in.'
            : 'Account created.'
        );
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Study Preferences */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
        <h3 className="text-sm font-semibold text-[var(--text)]">Goals &amp; Timers</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              Daily Goal (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={960}
              value={data.settings.dailyGoalMinutes}
              onChange={(e) =>
                updateSettings({ dailyGoalMinutes: Math.max(15, Number(e.target.value) || 60) })
              }
              className="font-mono-num w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              Pomodoro Focus (min)
            </label>
            <input
              type="number"
              min={5}
              max={120}
              value={data.settings.pomodoroFocusMin}
              onChange={(e) =>
                updateSettings({ pomodoroFocusMin: Math.max(5, Number(e.target.value) || 25) })
              }
              className="font-mono-num w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              Short Break (min)
            </label>
            <input
              type="number"
              min={1}
              max={45}
              value={data.settings.pomodoroShortBreakMin}
              onChange={(e) =>
                updateSettings({
                  pomodoroShortBreakMin: Math.max(1, Number(e.target.value) || 5)
                })
              }
              className="font-mono-num w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              Long Break (min)
            </label>
            <input
              type="number"
              min={5}
              max={60}
              value={data.settings.pomodoroLongBreakMin}
              onChange={(e) =>
                updateSettings({
                  pomodoroLongBreakMin: Math.max(5, Number(e.target.value) || 15)
                })
              }
              className="font-mono-num w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              Target Exam / Goal Label (optional)
            </label>
            <input
              type="text"
              maxLength={40}
              placeholder="e.g. Final Exam"
              value={data.settings.targetExamTitle}
              onChange={(e) => updateSettings({ targetExamTitle: e.target.value })}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              Target Exam Date (optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={data.settings.targetExamDate}
                onChange={(e) => updateSettings({ targetExamDate: e.target.value })}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
              {data.settings.targetExamDate && (
                <button
                  type="button"
                  onClick={() => updateSettings({ targetExamDate: '', targetExamTitle: '' })}
                  className="rounded-lg border border-[var(--border)] px-2.5 py-2 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {wakeLockSupported && (
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-xs text-[var(--text-muted)]">
            <input
              type="checkbox"
              checked={data.settings.keepScreenAwake}
              onChange={(e) => updateSettings({ keepScreenAwake: e.target.checked })}
              className="h-3.5 w-3.5 accent-[var(--accent)]"
            />
            <span>Keep screen awake automatically while study timer is running</span>
          </label>
        )}
      </section>

      {/* Subjects Manager */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
        <h3 className="text-sm font-semibold text-[var(--text)]">Subjects</h3>
        <form onSubmit={handleAddSubject} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="text"
            maxLength={28}
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            placeholder="New subject name (e.g. Biology)"
            className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="flex items-center gap-1.5">
            {SUBJECT_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setNewSubColor(color)}
                aria-label={`Select color ${color}`}
                className={`h-6 w-6 rounded-full border-2 ${
                  newSubColor === color ? 'border-[var(--text)] scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {activeSubjects.map((sub) =>
            editingSubId === sub.id ? (
              <form
                key={sub.id}
                onSubmit={handleSaveSubjectEdit}
                className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--accent)] bg-[var(--bg)] px-2.5 py-1.5"
              >
                <input
                  type="text"
                  autoFocus
                  maxLength={28}
                  value={editSubName}
                  onChange={(e) => setEditSubName(e.target.value)}
                  className="w-28 bg-transparent text-xs text-[var(--text)] focus:outline-none"
                />
                <div className="flex items-center gap-1">
                  {SUBJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditSubColor(c)}
                      aria-label={`Color ${c}`}
                      className={`h-3.5 w-3.5 rounded-full ${
                        editSubColor === c ? 'ring-1 ring-[var(--text)] ring-offset-1 ring-offset-[var(--bg)]' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  aria-label="Save subject"
                  className="rounded p-0.5 text-[var(--success)] hover:bg-[var(--bg-subtle)]"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSubId(null)}
                  aria-label="Cancel edit"
                  className="rounded p-0.5 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <div
                key={sub.id}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--text)]"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sub.color }} />
                <span>{sub.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubId(sub.id);
                    setEditSubName(sub.name);
                    setEditSubColor(sub.color);
                  }}
                  aria-label={`Edit ${sub.name}`}
                  className="text-[var(--text-faint)] hover:text-[var(--text)]"
                >
                  <Edit2 className="h-3 w-3" />
                </button>
                {activeSubjects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteSubject(sub.id)}
                    aria-label={`Remove ${sub.name}`}
                    className="text-[var(--text-faint)] hover:text-red-500"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </section>

      {/* Data Export & Backup */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
        <h3 className="text-sm font-semibold text-[var(--text)]">Backup &amp; Export</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          All study logs live locally on your device first. Export anytime for Excel or backup.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON Backup
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV (Excel)
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)]"
          >
            <Upload className="h-3.5 w-3.5" /> Restore JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
        {statusMsg && <p className="mt-2.5 text-xs text-[var(--success)]">{statusMsg}</p>}
      </section>

      {/* Optional Supabase Cloud Sync */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
        <div className="flex items-center gap-2">
          <Cloud className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-sm font-semibold text-[var(--text)]">
            Cloud Sync (Optional Supabase)
          </h3>
        </div>

        {!supabaseEnabled ? (
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
            Running in <strong className="text-[var(--text)]">100% Offline Local Mode</strong>. If
            you want cross-device sync between your phone APK and laptop, add{' '}
            <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[11px]">
              VITE_SUPABASE_URL
            </code>{' '}
            and{' '}
            <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[11px]">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            in Vercel / <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[11px]">.env</code>{' '}
            and run <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[11px]">supabase/schema.sql</code>.
          </p>
        ) : cloudUser ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[var(--text)]">
                Signed in as <span className="font-medium">{cloudUser.email}</span>
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Last synced:{' '}
                {data.lastSyncedAt ? new Date(data.lastSyncedAt).toLocaleString() : 'Not yet synced'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void syncNow()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing...' : 'Sync Now'}
              </button>
              <button
                type="button"
                onClick={() => void cloudSignOut()}
                className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit} className="mt-3 max-w-sm space-y-2.5">
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAuthMode('signin')}
                className={`font-medium ${
                  authMode === 'signin' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                Sign In
              </button>
              <span className="text-[var(--text-faint)]">•</span>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`font-medium ${
                  authMode === 'signup' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                Create Account
              </button>
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              {authMode === 'signin' ? 'Sign In & Sync' : 'Create Sync Account'}
            </button>
          </form>
        )}

        {syncError && <p className="mt-2 text-xs text-red-500">{syncError}</p>}
        {authMsg && <p className="mt-2 text-xs text-[var(--success)]">{authMsg}</p>}
      </section>
    </div>
  );
};
