import type { Metadata, Viewport } from 'next';
import './globals.css';
import { PushAutoPrompt } from '@/components/PushAutoPrompt';
import { PushControls } from '@/components/PushControls';

export const metadata: Metadata = {
  title: 'Squad Study',
  description: 'Co-op study rooms, synced timers, squads and an AI study companion.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icon.png?v=2',
    shortcut: '/icon.png?v=2',
    apple: '/icon.png?v=2',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Squad Study',
  },
};
export const viewport: Viewport = { themeColor: '#070B14', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        {children}
        <div className="fixed bottom-4 left-4 z-40 max-w-xs">
          <PushControls lang="ar" />
        </div>
        <PushAutoPrompt lang="ar" />
      </body>
    </html>
  );
}
