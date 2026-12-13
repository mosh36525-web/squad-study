import { supabase } from './supabase';
import type { Member, Profile } from './types';

const s = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const n = (v: unknown, d = 0): number => (typeof v === 'number' ? v : d);
const arr = (v: unknown): string[] => (Array.isArray(v) ? (v as unknown[]).map(String) : []);
export const rand4 = (): string =>
  Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

function toRow(p: Profile) {
  return {
    code: p.code, name: p.name, age: p.age, grade: p.grade, curriculum: p.curriculum, subjects: p.subjects,
    avatar: p.avatar, xp: p.xp, coins: p.coins, streak: p.streak, last_study: p.lastStudy || null,
    squad_id: p.squadId, squad_name: p.squadName, buddy: p.buddy, badge: p.badge, owned: p.owned,
    updated_at: new Date().toISOString(),
  };
}
function fromRow(r: Record<string, unknown>): Profile {
  return {
    code: s(r.code), name: s(r.name), age: n(r.age), grade: s(r.grade), curriculum: s(r.curriculum), subjects: arr(r.subjects),
    avatar: s(r.avatar, 'emoji:🦊'), xp: n(r.xp), coins: n(r.coins), streak: n(r.streak), lastStudy: s(r.last_study),
    squadId: typeof r.squad_id === 'string' ? r.squad_id : null, squadName: s(r.squad_name), buddy: s(r.buddy),
    badge: s(r.badge), owned: arr(r.owned),
  };
}

export async function pushProfile(p: Profile): Promise<{ ok: boolean; err?: string }> {
  if (!supabase) return { ok: false, err: 'Supabase client is null (check NEXT_PUBLIC_SUPABASE_URL / ANON_KEY).' };
  try {
    const { error } = await supabase.from('students').upsert(toRow(p));
    if (error) return { ok: false, err: error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, err: e instanceof Error ? e.message : String(e) };
  }
}
export async function fetchProfile(code: string): Promise<Profile | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.from('students').select('*').eq('code', code).maybeSingle();
    return data ? fromRow(data as Record<string, unknown>) : null;
  } catch { return null; }
}
export async function uploadAvatar(code: string, dataUrl: string): Promise<string | null> {
  if (!supabase) return null;
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const { error } = await supabase.storage.from('avatars').upload(`${code}.jpg`, blob, { upsert: true, contentType: 'image/jpeg' });
    if (error) return null;
    return supabase.storage.from('avatars').getPublicUrl(`${code}.jpg`).data.publicUrl + '?v=' + Date.now();
  } catch { return null; }
}
export async function createSquad(name: string): Promise<string | null> {
  if (!supabase) return null;
  const code = 'SQ-' + rand4();
  const { error } = await supabase.from('squads').insert({ code, name });
  return error ? null : code;
}
export async function getSquad(code: string): Promise<{ code: string; name: string } | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('squads').select('code,name').eq('code', code).maybeSingle();
  return data ? { code: s(data.code), name: s(data.name) } : null;
}
export async function members(squadId: string): Promise<Member[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('students').select('code,name,avatar,xp,streak,last_study').eq('squad_id', squadId);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    code: s(r.code), name: s(r.name), avatar: s(r.avatar, 'emoji:🙂'), xp: n(r.xp), streak: n(r.streak), lastStudy: s(r.last_study),
  }));
}