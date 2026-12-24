export interface StudySection {
  id: number;
  slug: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  route: string;
  status: "ready" | "in-progress" | "planned";
  features: string[];
}

export const SQUAD_SECTIONS: StudySection[] = [
  {
    id: 1,
    slug: "study-core",
    titleAr: "أساسيات المذاكرة",
    titleEn: "Study Core",
    summaryAr: "المؤقت، المهام، المواد، الفصول، الامتحانات، وتنظيم وقت المذاكرة.",
    route: "/",
    status: "ready",
    features: ["المؤقت", "المهام", "المواد", "الفصول", "الامتحانات", "تنظيم وقت المذاكرة"],
  },
  {
    id: 2,
    slug: "ai-lab",
    titleAr: "معمل الذكاء الاصطناعي",
    titleEn: "AI Study Lab",
    summaryAr: "المدرس الذكي، تحليل PDF، إنشاء الكورسات، الملخصات، الاختبارات، الفلاش كارد، والخرائط الذهنية.",
    route: "/sections/ai-lab",
    status: "in-progress",
    features: ["المدرس الذكي", "تحليل PDF", "إنشاء الكورسات", "الملخصات", "الاختبارات", "الفلاش كارد", "الخرائط الذهنية"],
  },
  {
    id: 3,
    slug: "squad-multiplayer",
    titleAr: "المذاكرة الجماعية",
    titleEn: "Squad Multiplayer",
    summaryAr: "غرف المذاكرة، الصوت، السبورة، مشاركة الملفات، الاختبارات الجماعية، والمساعد الذكي داخل الغرف.",
    route: "/sections/squad-multiplayer",
    status: "in-progress",
    features: ["غرف المذاكرة", "الصوت", "السبورة", "مشاركة الملفات", "الاختبارات الجماعية", "المساعد الذكي داخل الغرف"],
  },
  {
    id: 4,
    slug: "social-competition",
    titleAr: "المجتمع والمنافسة",
    titleEn: "Social & Competition",
    summaryAr: "الأصدقاء، المنشورات، التحديات، ترتيب الطلاب، الحروب بين الفرق، ونظام المستويات.",
    route: "/sections/social-competition",
    status: "in-progress",
    features: ["الأصدقاء", "المنشورات", "التحديات", "ترتيب الطلاب", "الحروب بين الفرق", "نظام المستويات"],
  },
  {
    id: 5,
    slug: "squad-universe",
    titleAr: "عالم Squad الافتراضي",
    titleEn: "Squad Universe",
    summaryAr: "الشخصيات، الغرف الشخصية، العالم الافتراضي، التخصيص، والمتجر والمكافآت.",
    route: "/sections/squad-universe",
    status: "in-progress",
    features: ["الشخصيات", "الغرف الشخصية", "العالم الافتراضي", "التخصيص", "المتجر والمكافآت"],
  },
  {
    id: 6,
    slug: "analytics-growth",
    titleAr: "التحليلات والتطور",
    titleEn: "Analytics & Growth",
    summaryAr: "إحصائيات المذاكرة، خريطة النشاط، متابعة التقدم، واكتشاف نقاط الضعف والتوصيات.",
    route: "/sections/analytics-growth",
    status: "in-progress",
    features: ["إحصائيات المذاكرة", "خريطة النشاط", "متابعة التقدم", "اكتشاف نقاط الضعف", "التوصيات"],
  },
  {
    id: 7,
    slug: "extra-study-tools",
    titleAr: "أدوات الدراسة الإضافية",
    titleEn: "Extra Study Tools",
    summaryAr: "الملاحظات، مكتبة الملفات، أصوات التركيز، وضع المذاكرة للمتصفح، والشهادات.",
    route: "/sections/extra-study-tools",
    status: "in-progress",
    features: ["الملاحظات", "مكتبة الملفات", "أصوات التركيز", "وضع المذاكرة للمتصفح", "الشهادات"],
  },
  {
    id: 8,
    slug: "notifications-offline",
    titleAr: "الإشعارات والعمل دون إنترنت",
    titleEn: "Notifications & Offline",
    summaryAr: "الإشعارات الذكية، وضع Offline، المزامنة، وتجربة PWA.",
    route: "/sections/notifications-offline",
    status: "in-progress",
    features: ["الإشعارات الذكية", "وضع Offline", "المزامنة", "تجربة PWA"],
  },
  {
    id: 9,
    slug: "mobile-localization",
    titleAr: "تجربة الهاتف واللغات",
    titleEn: "Mobile & Localization",
    summaryAr: "تحسين الموبايل والتابلت، تعدد اللغات، وإمكانية الوصول.",
    route: "/sections/mobile-localization",
    status: "in-progress",
    features: ["تحسين الموبايل والتابلت", "تعدد اللغات", "إمكانية الوصول"],
  },
  {
    id: 10,
    slug: "admin-moderation",
    titleAr: "لوحة الإدارة والإشراف",
    titleEn: "Admin & Moderation",
    summaryAr: "إدارة المستخدمين، الغرف، البلاغات، المحتوى، والإحصائيات العامة.",
    route: "/sections/admin-moderation",
    status: "in-progress",
    features: ["إدارة المستخدمين", "الغرف", "البلاغات", "المحتوى", "الإحصائيات العامة"],
  },
  {
    id: 11,
    slug: "security-privacy",
    titleAr: "الأمان والخصوصية",
    titleEn: "Security & Privacy",
    summaryAr: "الصلاحيات، حماية البيانات، مكافحة الغش، وسياسات الخصوصية.",
    route: "/sections/security-privacy",
    status: "in-progress",
    features: ["الصلاحيات", "حماية البيانات", "مكافحة الغش", "سياسات الخصوصية"],
  },
];