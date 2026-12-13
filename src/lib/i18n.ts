export type Lang = 'en' | 'ar';
const d = {
  home: ['Home', 'الرئيسية'], room: ['Study room', 'غرفة المذاكرة'], ai: ['AI companion', 'مساعد الذكاء'],
  squad: ['Squad', 'الفريق'], quests: ['Quests', 'المهام'], shop: ['Shop', 'المتجر'], stats: ['Weekly stats', 'إحصاءات الأسبوع'],
  zen: ['Zen mode', 'وضع الهدوء'], settings: ['Settings', 'الإعدادات'], welcome: ['Welcome to Squad Study', 'أهلاً بك في سكواد ستادي'],
  tagline: ['Study together, whatever your curriculum.', 'ذاكر مع أصدقائك، أيّاً كان منهجك.'],
  name: ['Your name', 'اسمك'], age: ['Age', 'العمر'], grade: ['School year / grade', 'السنة الدراسية'],
  curriculum: ['Curriculum', 'المنهج'], subjects: ['Subjects (comma separated)', 'المواد (مفصولة بفاصلة)'],
  start: ['Create my profile', 'أنشئ ملفي'], restore: ['Have a Student Code?', 'لديك رمز طالب؟'], restoreBtn: ['Restore', 'استعادة'],
  focus: ['Focus', 'تركيز'], goal: ['Session goal', 'هدف الجلسة'], goals: ['Goals', 'الأهداف'], todo: ['Quick to-do', 'مهام سريعة'],
  sounds: ['Soundscapes', 'أجواء صوتية'], shared: ['Shared', 'مشتركة'], personal: ['Personal', 'شخصية'],
  go: ['Start', 'ابدأ'], pause: ['Pause', 'إيقاف مؤقت'], stop: ['Stop', 'إيقاف'], reset: ['Reset', 'إعادة'], finish: ['Finish', 'إنهاء'],
  send: ['Send', 'إرسال'], hand: ['Raise hand', 'رفع اليد'], offline: ['You are offline. Timers and notes still work.', 'أنت غير متصل. المؤقتات والملاحظات تعمل.'],
  level: ['Level', 'المستوى'], streak: ['day streak', 'أيام متتالية'], add: ['Add', 'إضافة'], claim: ['Claim', 'استلام'],
  create: ['Create squad', 'إنشاء فريق'], join: ['Join', 'انضمام'], leave: ['Leave squad', 'مغادرة الفريق'], buddy: ['Study buddy', 'رفيق المذاكرة'],
  today: ['Today', 'اليوم'], mastery: ['Mastery check', 'اختبار الإتقان'], plan: ['Study planner', 'مخطط المذاكرة'], chat: ['Chat', 'محادثة'],
  socratic: ['Socratic mode', 'الوضع السقراطي'], switchAcc: ['Switch account', 'تبديل الحساب'], language: ['Language', 'اللغة'],
} as const;
export type K = keyof typeof d;
export const tr = (l: Lang, k: K): string => d[k][l === 'en' ? 0 : 1];