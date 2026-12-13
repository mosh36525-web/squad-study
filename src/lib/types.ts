export type Profile = {
  code: string; name: string; age: number; grade: string; curriculum: string; subjects: string[];
  avatar: string; xp: number; coins: number; streak: number; lastStudy: string;
  squadId: string | null; squadName: string; buddy: string; badge: string; owned: string[];
};
export type Member = { code: string; name: string; avatar: string; xp: number; streak: number; lastStudy: string };
export type QItem = { q: string; options: string[]; answer: number; why: string };
export type AiCtx = { name: string; age: number; grade: string; curriculum: string; subject: string; goal: string; lang: string };