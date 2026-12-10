import { AnimatedBackground } from '@/components/animated-background';
import type { Metadata, Viewport } from 'next';
import { Cairo } from 'next/font/google';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Squad Study | ذاكر معاً.. انمُ معاً',
  description: 'منصة المذاكرة الجماعية: جلسات تركيز، مخطط دراسي، مجموعات، إنجازات ومساعد ذكي.',
  applicationName: 'Squad Study',
};

export const viewport: Viewport = {
  themeColor: '#07111e',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className="overflow-x-hidden">
      <body className={`${cairo.variable} overflow-x-hidden antialiased`}>
        <AnimatedBackground />
        {children}
      </body>
    </html>
  );
}