import React, { useMemo, useState } from 'react';
import { Play, Plus, Trash2 } from 'lucide-react';
import { useDaymark } from '../../context/DaymarkContext';

interface TasksViewProps {
  onJumpToTimer: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({ onJumpToTimer }) => {
  const {
    data,
    todayKey,
    addTask,
    toggleTask,
    deleteTask,
    clearCompletedTasks,
    startTaskInTimer
  } = useDaymark();

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<string>(
    data.subjects.find((s) => !s.deletedAt)?.id ?? ''
  );
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');

  const activeSubjects = useMemo(() => data.subjects.filter((s) => !s.deletedAt), [data.subjects]);
  const subjectMap = useMemo(() => new Map(data.subjects.map((s) => [s.id, s])), [data.subjects]);

  const dateTasks = useMemo(
    () => data.tasks.filter((t) => !t.deletedAt && t.dateKey === selectedDate),
    [data.tasks, selectedDate]
  );

  const visibleTasks = useMemo(() => {
    if (filter === 'open') return dateTasks.filter((t) => !t.completed);
    if (filter === 'done') return dateTasks.filter((t) => t.completed);
    return dateTasks;
  }, [dateTasks, filter]);

  const completedCount = dateTasks.filter((t) => t.completed).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask(title, selectedDate, subjectId || null);
    setTitle('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">Study Checklist</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Plan daily topics and launch any task straight into the timer
          </p>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      {/* Add Task Form */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:flex-row"
      >
        <input
          type="text"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What do you want to finish?"
          className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] focus:border-[var(--accent)] focus:outline-none"
        />
        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          {activeSubjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" /> Add Task
        </button>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
          {(['all', 'open', 'done'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                filter === tab
                  ? 'bg-[var(--bg-subtle)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {completedCount > 0 && (
          <button
            type="button"
            onClick={() => clearCompletedTasks(selectedDate)}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            Clear {completedCount} completed
          </button>
        )}
      </div>

      {/* Task List */}
      {visibleTasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-10 text-center text-xs text-[var(--text-muted)]">
          No tasks for {selectedDate} in this view.
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]">
          {visibleTasks.map((task) => {
            const sub = task.subjectId ? subjectMap.get(task.subjectId) : null;
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]/40"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                  <div className="min-w-0">
                    <div
                      className={`truncate text-sm ${
                        task.completed
                          ? 'text-[var(--text-faint)] line-through'
                          : 'font-medium text-[var(--text)]'
                      }`}
                    >
                      {task.title}
                    </div>
                    {sub && (
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: sub.color }}
                        />
                        {sub.name}
                      </div>
                    )}
                  </div>
                </label>

                <div className="flex items-center gap-1.5">
                  {!task.completed && (
                    <button
                      type="button"
                      onClick={() => {
                        startTaskInTimer(task);
                        onJumpToTimer();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <Play className="h-3 w-3" /> Focus
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    aria-label="Delete task"
                    className="rounded-lg p-1.5 text-[var(--text-faint)] hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
