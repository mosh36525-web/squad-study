import { supabase } from "./supabase";

export interface SyncTask {
  id: number | string;
  title: string;
  subject: string;
  time: string;
  done: boolean;
  priority: string;
}

export interface SyncNote {
  id: number | string;
  title: string;
  body: string;
  color: string;
  date: string;
}

export interface SyncPrefs {
  theme: string;
  accent: string;
  selectedSubject: string;
}

async function getCurrentUserId(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function pullStudyDataFromSupabase(): Promise<{
  tasks?: SyncTask[];
  notes?: SyncNote[];
  prefs?: SyncPrefs;
} | null> {
  if (!supabase) return null;
  const userId = await getCurrentUserId();
  if (!userId) return null;

  try {
    const [tasksRes, notesRes, prefsRes] = await Promise.all([
      supabase
        .from("study_tasks")
        .select("id,title,subject,time_label,priority,done,updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false }),
      supabase
        .from("study_notes")
        .select("id,title,body,color,date_label,updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false }),
      supabase
        .from("study_preferences")
        .select("theme,accent,selected_subject")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

    const result: { tasks?: SyncTask[]; notes?: SyncNote[]; prefs?: SyncPrefs } = {};

    if (!tasksRes.error && tasksRes.data && tasksRes.data.length > 0) {
      result.tasks = tasksRes.data.map((r) => ({
        id: r.id,
        title: r.title,
        subject: r.subject,
        time: r.time_label,
        done: Boolean(r.done),
        priority: r.priority,
      }));
    }

    if (!notesRes.error && notesRes.data && notesRes.data.length > 0) {
      result.notes = notesRes.data.map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        color: r.color,
        date: r.date_label,
      }));
    }

    if (!prefsRes.error && prefsRes.data) {
      result.prefs = {
        theme: prefsRes.data.theme,
        accent: prefsRes.data.accent,
        selectedSubject: prefsRes.data.selected_subject,
      };
    }

    return result;
  } catch {
    return null;
  }
}

export async function syncTasksToSupabase(tasks: SyncTask[]): Promise<void> {
  if (!supabase) return;
  const userId = await getCurrentUserId();
  if (!userId) return;
  const now = new Date().toISOString();

  const rows = tasks.map((t) => ({
    id: `${userId}:${t.id}`,
    user_id: userId,
    title: t.title,
    subject: t.subject,
    time_label: t.time,
    priority: t.priority,
    done: Boolean(t.done),
    updated_at: now,
  }));

  try {
    await supabase.from("study_tasks").upsert(rows, { onConflict: "id" });
  } catch {
    // تجاهل أخطاء الشبكة
  }
}

export async function syncNotesToSupabase(notes: SyncNote[]): Promise<void> {
  if (!supabase) return;
  const userId = await getCurrentUserId();
  if (!userId) return;
  const now = new Date().toISOString();

  const rows = notes.map((n) => ({
    id: `${userId}:${n.id}`,
    user_id: userId,
    title: n.title,
    body: n.body,
    color: n.color,
    date_label: n.date,
    updated_at: now,
  }));

  try {
    await supabase.from("study_notes").upsert(rows, { onConflict: "id" });
  } catch {
    // تجاهل أخطاء الشبكة
  }
}

export async function syncPrefsToSupabase(prefs: SyncPrefs): Promise<void> {
  if (!supabase) return;
  const userId = await getCurrentUserId();
  if (!userId) return;

  try {
    await supabase.from("study_preferences").upsert(
      {
        user_id: userId,
        theme: prefs.theme,
        accent: prefs.accent,
        selected_subject: prefs.selectedSubject,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
  } catch {
    // تجاهل أخطاء الشبكة
  }
}
