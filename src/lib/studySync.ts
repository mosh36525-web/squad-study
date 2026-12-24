import { supabase } from "./supabase";

const CLIENT_KEY_STORAGE = "squad_study_client_key_v1";

export function getClientKey(): string {
  if (typeof window === "undefined") return "server";
  try {
    let key = localStorage.getItem(CLIENT_KEY_STORAGE);
    if (!key) {
      key =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `client_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(CLIENT_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return "default_client";
  }
}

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

export async function pullStudyDataFromSupabase(): Promise<{
  tasks?: SyncTask[];
  notes?: SyncNote[];
  prefs?: SyncPrefs;
} | null> {
  if (!supabase) return null;
  const clientKey = getClientKey();

  try {
    const [tasksRes, notesRes, prefsRes] = await Promise.all([
      supabase
        .from("study_tasks")
        .select("id,title,subject,time_label,priority,done,updated_at")
        .eq("client_key", clientKey)
        .order("updated_at", { ascending: false }),
      supabase
        .from("study_notes")
        .select("id,title,body,color,date_label,updated_at")
        .eq("client_key", clientKey)
        .order("updated_at", { ascending: false }),
      supabase
        .from("study_preferences")
        .select("theme,accent,selected_subject")
        .eq("client_key", clientKey)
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
  const clientKey = getClientKey();
  const now = new Date().toISOString();

  const rows = tasks.map((t) => ({
    id: String(t.id),
    client_key: clientKey,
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
    // تجاهل أخطاء الشبكة؛ localStorage يحفظ الحالة محلياً
  }
}

export async function syncNotesToSupabase(notes: SyncNote[]): Promise<void> {
  if (!supabase) return;
  const clientKey = getClientKey();
  const now = new Date().toISOString();

  const rows = notes.map((n) => ({
    id: String(n.id),
    client_key: clientKey,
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
  const clientKey = getClientKey();

  try {
    await supabase.from("study_preferences").upsert(
      {
        client_key: clientKey,
        theme: prefs.theme,
        accent: prefs.accent,
        selected_subject: prefs.selectedSubject,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "client_key" }
    );
  } catch {
    // تجاهل أخطاء الشبكة
  }
}
