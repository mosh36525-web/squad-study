'use client';

import { useEffect, useRef } from 'react';

type Particle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  hue: 'gold' | 'teal';
};

export function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let width = 0;
    let height = 0;
    let pointerX = 0.5;
    let pointerY = 0.35;

    const particles: Particle[] = [];

    function resize() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function initParticles() {
      particles.length = 0;
      const count = Math.min(42, Math.max(18, Math.floor((width * height) / 42000)));
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.2 + Math.random() * 2.4,
          vx: (Math.random() - 0.5) * 0.28,
          vy: -0.12 - Math.random() * 0.24,
          alpha: 0.14 + Math.random() * 0.32,
          hue: i % 3 === 0 ? 'gold' : 'teal',
        });
      }
    }

    function onPointerMove(e: PointerEvent) {
      if (width > 0 && height > 0) {
        pointerX = e.clientX / width;
        pointerY = e.clientY / height;
      }
    }

    function drawFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const glow1X = width * (0.22 + (pointerX - 0.5) * 0.14);
      const glow1Y = height * (0.2 + (pointerY - 0.5) * 0.14);
      const g1 = ctx.createRadialGradient(glow1X, glow1Y, 10, glow1X, glow1Y, Math.max(width, height) * 0.45);
      g1.addColorStop(0, 'rgba(56, 232, 214, 0.08)');
      g1.addColorStop(1, 'rgba(56, 232, 214, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const glow2X = width * (0.78 - (pointerX - 0.5) * 0.12);
      const glow2Y = height * (0.68 - (pointerY - 0.5) * 0.12);
      const g2 = ctx.createRadialGradient(glow2X, glow2Y, 10, glow2X, glow2Y, Math.max(width, height) * 0.42);
      g2.addColorStop(0, 'rgba(240, 189, 101, 0.075)');
      g2.addColorStop(1, 'rgba(240, 189, 101, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      for (const p of particles) {
        if (!reduceMotion) {
          p.x += p.vx + (pointerX - 0.5) * 0.08;
          p.y += p.vy;
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle =
          p.hue === 'gold'
            ? `rgba(240, 189, 101, ${p.alpha})`
            : `rgba(56, 232, 214, ${p.alpha})`;
        ctx.fill();
      }

      if (!reduceMotion) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    }

    resize();
    initParticles();
    drawFrame();

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="ambient-aurora" />
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}