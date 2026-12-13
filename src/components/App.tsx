'use client';
import { useEffect } from 'react';
import type { Profile } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { useLocal } from '@/lib/useLocal';
import Onboarding from './Onboarding';
import Home from './Home';

export default function App() {
  const [profile, setProfile, ready] = useLocal<Profile | null>('squad.profile', null);
  const [lang, setLang] = useLocal<Lang>('squad.lang', 'en');
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  if (!ready) return <div className="grid min-h-screen place-items-center text-cyan-300">…</div>;
  if (!profile) return <Onboarding lang={lang} setLang={setLang} onDone={(p) => setProfile(p)} />;
  return (
    <Home
      profile={profile}
      setProfile={(f) => setProfile((p) => (p ? f(p) : p))}
      lang={lang}
      setLang={setLang}
      onSignOut={() => setProfile(null)}
    />
  );
}