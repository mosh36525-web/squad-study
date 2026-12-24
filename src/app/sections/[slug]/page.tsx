import { SquadVoiceRoom } from "@/components/SquadVoiceRoom";
import { AiLabPanel } from "@/components/AiLabPanel";
import { NotificationsOfflinePanel } from "@/components/NotificationsOfflinePanel";
import { AnalyticsGrowthPanel } from "@/components/AnalyticsGrowthPanel";
import { ExtraStudyToolsPanel } from "@/components/ExtraStudyToolsPanel";
import { SocialCompetitionPanel } from "@/components/SocialCompetitionPanel";
import { SquadUniversePanel } from "@/components/SquadUniversePanel";
import { MobileLocalizationPanel } from "@/components/MobileLocalizationPanel";
import { AdminModerationPanel } from "@/components/AdminModerationPanel";
import { SecurityPrivacyPanel } from "@/components/SecurityPrivacyPanel";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SQUAD_SECTIONS } from "@/config/sections";

export function generateStaticParams() {
  return SQUAD_SECTIONS.map((s) => ({ slug: s.slug }));
}

const STATUS_LABEL: Record<string, string> = {
  ready: "جاهز",
  "in-progress": "قيد التطوير",
  planned: "مخطط له",
};

export default function SectionPage({ params }: { params: { slug: string } }) {
  const section = SQUAD_SECTIONS.find((s) => s.slug === params.slug);
  if (!section) notFound();

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm opacity-75">
            القسم {section.id} — {section.titleEn} · {STATUS_LABEL[section.status] ?? section.status}
          </p>
          <h1 className="text-2xl font-bold">{section.titleAr}</h1>
        </div>
        <Link
          href="/"
          className="rounded-xl border px-4 py-2 text-sm transition hover:opacity-90"
        >
          العودة للرئيسية
        </Link>
      </div>

      <p className="leading-relaxed opacity-90">{section.summaryAr}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        {section.features.map((feat) => (
          <div key={feat} className="rounded-xl border p-4 text-sm font-medium">
            {feat}
          </div>
        ))}
      </div>
      {section.slug === "squad-multiplayer" && <SquadVoiceRoom />}
      {section.slug === "ai-lab" && <AiLabPanel />}
      {section.slug === "notifications-offline" && <NotificationsOfflinePanel />}
      {section.slug === "analytics-growth" && <AnalyticsGrowthPanel />}
      {section.slug === "extra-study-tools" && <ExtraStudyToolsPanel />}
      {section.slug === "social-competition" && <SocialCompetitionPanel />}
      {section.slug === "squad-universe" && <SquadUniversePanel />}
      {section.slug === "mobile-localization" && <MobileLocalizationPanel />}
      {section.slug === "admin-moderation" && <AdminModerationPanel />}
      {section.slug === "security-privacy" && <SecurityPrivacyPanel />}
    </main>
  );
}