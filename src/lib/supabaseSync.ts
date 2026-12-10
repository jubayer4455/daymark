import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { DaymarkData, StudySession, StudyTask, Subject } from '../types';
import { APP_CONFIG, isSupabaseConfigured } from './config';
import { mergeByUpdatedAt } from './storage';

let clientInstance: SupabaseClient | null = null;

/** Lazily load Supabase SDK only when env variables are configured. */
export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;
  if (clientInstance) return clientInstance;
  const { createClient } = await import('@supabase/supabase-js');
  clientInstance = createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true
    }
  });
  return clientInstance;
}

export async function getCurrentUser(): Promise<User | null> {
  const client = await getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function signInWithEmail(email: string, password: string): Promise<{ user: User | null; error: string | null }> {
  const client = await getSupabaseClient();
  if (!client) return { user: null, error: 'Supabase is not configured.' };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  return { user: data.user ?? null, error: error?.message ?? null };
}

export async function signUpWithEmail(email: string, password: string): Promise<{ user: User | null; error: string | null; needsConfirmation?: boolean }> {
  const client = await getSupabaseClient();
  if (!client) return { user: null, error: 'Supabase is not configured.' };
  const { data, error } = await client.auth.signUp({ email, password });
  return {
    user: data.user ?? null,
    error: error?.message ?? null,
    needsConfirmation: Boolean(data.user && !data.session)
  };
}

export async function signOutSupabase(): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function syncWithSupabase(local: DaymarkData): Promise<{ merged: DaymarkData; error: string | null }> {
  const client = await getSupabaseClient();
  if (!client) return { merged: local, error: 'Supabase not configured' };

  const { data: userRes } = await client.auth.getUser();
  const user = userRes.user;
  if (!user) return { merged: local, error: 'Please sign in first' };

  const [subRes, sesRes, taskRes, setRes] = await Promise.all([
    client.from('subjects').select('id,name,color,updated_at,deleted_at'),
    client.from('study_sessions').select('id,date_key,subject_id,start_time,end_time,duration_sec,mode,note,updated_at,deleted_at'),
    client.from('study_tasks').select('id,date_key,subject_id,title,completed,updated_at,deleted_at'),
    client.from('user_settings').select('daily_goal_minutes,pomodoro_focus_min,pomodoro_short_break_min,pomodoro_long_break_min,theme,keep_screen_awake,target_exam_title,target_exam_date,updated_at').maybeSingle()
  ]);

  const firstErr = subRes.error || sesRes.error || taskRes.error || setRes.error;
  if (firstErr) {
    return { merged: local, error: firstErr.message };
  }

  const remoteSubjects: Subject[] = (subRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    updatedAt: Number(r.updated_at),
    deletedAt: r.deleted_at ? Number(r.deleted_at) : null
  }));

  const remoteSessions: StudySession[] = (sesRes.data ?? []).map((r) => ({
    id: r.id,
    dateKey: r.date_key,
    subjectId: r.subject_id,
    startTime: Number(r.start_time),
    endTime: Number(r.end_time),
    durationSec: Number(r.duration_sec),
    mode: r.mode,
    note: r.note ?? '',
    updatedAt: Number(r.updated_at),
    deletedAt: r.deleted_at ? Number(r.deleted_at) : null
  }));

  const remoteTasks: StudyTask[] = (taskRes.data ?? []).map((r) => ({
    id: r.id,
    dateKey: r.date_key,
    subjectId: r.subject_id,
    title: r.title,
    completed: Boolean(r.completed),
    updatedAt: Number(r.updated_at),
    deletedAt: r.deleted_at ? Number(r.deleted_at) : null
  }));

  const mergedSubjects = mergeByUpdatedAt(local.subjects, remoteSubjects);
  const mergedSessions = mergeByUpdatedAt(local.sessions, remoteSessions);
  const mergedTasks = mergeByUpdatedAt(local.tasks, remoteTasks);

  let mergedSettings = local.settings;
  if (setRes.data && Number(setRes.data.updated_at) > local.settings.updatedAt) {
    mergedSettings = {
      ...local.settings,
      dailyGoalMinutes: setRes.data.daily_goal_minutes,
      pomodoroFocusMin: setRes.data.pomodoro_focus_min,
      pomodoroShortBreakMin: setRes.data.pomodoro_short_break_min,
      pomodoroLongBreakMin: setRes.data.pomodoro_long_break_min,
      theme: setRes.data.theme === 'light' ? 'light' : 'dark',
      keepScreenAwake: Boolean(setRes.data.keep_screen_awake),
      targetExamTitle: setRes.data.target_exam_title ?? '',
      targetExamDate: setRes.data.target_exam_date ?? '',
      updatedAt: Number(setRes.data.updated_at)
    };
  }

  // Push merged delta back up with idempotent upsert
  const upserts = await Promise.all([
    mergedSubjects.length
      ? client.from('subjects').upsert(
          mergedSubjects.map((s) => ({
            id: s.id,
            user_id: user.id,
            name: s.name,
            color: s.color,
            updated_at: s.updatedAt,
            deleted_at: s.deletedAt ?? null
          })),
          { onConflict: 'user_id,id' }
        )
      : Promise.resolve({ error: null }),
    mergedSessions.length
      ? client.from('study_sessions').upsert(
          mergedSessions.map((s) => ({
            id: s.id,
            user_id: user.id,
            date_key: s.dateKey,
            subject_id: s.subjectId,
            start_time: s.startTime,
            end_time: s.endTime,
            duration_sec: s.durationSec,
            mode: s.mode,
            note: s.note,
            updated_at: s.updatedAt,
            deleted_at: s.deletedAt ?? null
          })),
          { onConflict: 'user_id,id' }
        )
      : Promise.resolve({ error: null }),
    mergedTasks.length
      ? client.from('study_tasks').upsert(
          mergedTasks.map((t) => ({
            id: t.id,
            user_id: user.id,
            date_key: t.dateKey,
            subject_id: t.subjectId,
            title: t.title,
            completed: t.completed,
            updated_at: t.updatedAt,
            deleted_at: t.deletedAt ?? null
          })),
          { onConflict: 'user_id,id' }
        )
      : Promise.resolve({ error: null }),
    client.from('user_settings').upsert({
      user_id: user.id,
      daily_goal_minutes: mergedSettings.dailyGoalMinutes,
      pomodoro_focus_min: mergedSettings.pomodoroFocusMin,
      pomodoro_short_break_min: mergedSettings.pomodoroShortBreakMin,
      pomodoro_long_break_min: mergedSettings.pomodoroLongBreakMin,
      theme: mergedSettings.theme,
      keep_screen_awake: mergedSettings.keepScreenAwake,
      target_exam_title: mergedSettings.targetExamTitle,
      target_exam_date: mergedSettings.targetExamDate,
      updated_at: mergedSettings.updatedAt
    })
  ]);

  const upsertErr = upserts.find((r) => r.error)?.error;
  if (upsertErr) {
    return { merged: local, error: upsertErr.message };
  }

  return {
    merged: {
      ...local,
      subjects: mergedSubjects,
      sessions: mergedSessions,
      tasks: mergedTasks,
      settings: mergedSettings,
      lastSyncedAt: Date.now()
    },
    error: null
  };
}
