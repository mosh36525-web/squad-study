import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Squad Study — مساحتك للمذاكرة",
  description: "مساحة مذاكرة شخصية وجماعية تساعدك تركز وتنجز.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
