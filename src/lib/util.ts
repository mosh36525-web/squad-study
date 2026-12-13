export const ymd = (off = 0): string => {
  const t = new Date(Date.now() + off * 86400000);
  return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const today = (): string => ymd(0);
export const fmt = (s: number): string => {
  const x = Math.max(0, Math.floor(s));
  const h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60);
  return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
};
export const lvl = (xp: number): number => Math.floor(Math.sqrt(xp / 60)) + 1;
export const lvlBase = (l: number): number => 60 * (l - 1) ** 2;
export const effStreak = (streak: number, last: string): number => (last === today() || last === ymd(-1) ? streak : 0);
export const uid = (): string => Math.random().toString(36).slice(2, 9);