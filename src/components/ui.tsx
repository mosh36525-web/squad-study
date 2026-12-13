import type { ReactNode } from 'react';

export function Av({ src, size = 40 }: { src: string; size?: number }) {
  if (src.startsWith('emoji:')) {
    return (
      <span style={{ width: size, height: size, fontSize: size * 0.55 }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400/30 via-cyan-400/20 to-violet-500/30 ring-1 ring-white/15">
        {src.slice(6)}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover ring-1 ring-white/20" />;
}

export function Card({ title, icon, children, className = '', id, right }: { title: string; icon: string; children: ReactNode; className?: string; id?: string; right?: ReactNode }) {
  return (
    <section id={id} className={`glass rounded-3xl p-4 sm:p-5 ${className}`}>
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-200"><span className="text-lg">{icon}</span>{title}</h2>
        {right}
      </header>
      {children}
    </section>
  );
}

export function Ring({ pct, size = 220, children }: { pct: number; size?: number; children: ReactNode }) {
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="55%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.08)" strokeWidth="10" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke="url(#rg)" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, pct)))} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function Sheet({ title, onClose, children, side = false }: { title: string; onClose: () => void; children: ReactNode; side?: boolean }) {
  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm ${side ? 'md:items-stretch md:justify-end' : 'md:items-center'}`} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className={`glass pop flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-ink-2/95 ${side ? 'md:h-full md:max-h-full md:max-w-lg md:rounded-none md:rounded-s-3xl' : 'md:max-w-3xl md:rounded-3xl'}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h3 className="font-semibold">{title}</h3>
          <button className="btn-ghost !px-2.5 !py-1" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}