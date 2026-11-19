import React, { useEffect, useRef } from 'react';

interface EmberParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftX: number;
  phase: number;
  alpha: number;
  isCrimson: boolean;
}

/**
 * Multi-layered luxury pitch-black animated backdrop featuring:
 * 1) 3 softly blurred Deep Burgundy & Crimson aurora light orbs
 * 2) 48px architectural micro-grid overlay (faint white & deep burgundy)
 * 3) Slow horizontal crimson shimmer line sweeping the viewport
 * 4) Lightweight HTML5 canvas micro-ember particle layer
 */
export const LuxuryAnimatedBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const createParticle = (randomY: boolean): EmberParticle => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + Math.random() * 40,
      radius: 0.9 + Math.random() * 1.9,
      speedY: 0.18 + Math.random() * 0.42,
      driftX: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.42,
      isCrimson: Math.random() < 0.72,
    });

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const particleCount = Math.min(
      46,
      Math.max(24, Math.floor((width * height) / 36000))
    );
    const particles: EmberParticle[] = Array.from(
      { length: particleCount },
      () => createParticle(true)
    );

    const drawFrame = (timeMs: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];

        if (!prefersReducedMotion) {
          p.y -= p.speedY;
          p.x += p.driftX + Math.sin(timeMs * 0.0008 + p.phase) * 0.14;

          if (p.y < -16) {
            particles[i] = createParticle(false);
            continue;
          }
          if (p.x < -16) p.x = width + 12;
          if (p.x > width + 16) p.x = -12;
        }

        const twinkle = prefersReducedMotion
          ? p.alpha
          : p.alpha * (0.65 + 0.35 * Math.sin(timeMs * 0.0018 + p.phase));

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);

        if (p.isCrimson) {
          ctx.fillStyle = `rgba(138, 0, 33, ${twinkle.toFixed(3)})`;
          ctx.shadowColor = 'rgba(138, 0, 33, 0.75)';
          ctx.shadowBlur = 8;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${(twinkle * 0.55).toFixed(3)})`;
          ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
          ctx.shadowBlur = 4;
        }

        ctx.fill();
      }

      ctx.shadowBlur = 0;

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    if (prefersReducedMotion) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#000000]"
    >
      {/* Layer 1: 3 Blurred Deep Burgundy & Crimson Aurora Light Orbs */}
      <div
        className="animate-aurora-1 absolute -top-40 left-[6%] h-[520px] w-[520px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(109, 0, 26, 0.58) 0%, rgba(138, 0, 33, 0.22) 48%, transparent 72%)',
        }}
      />
      <div
        className="animate-aurora-2 absolute top-[12%] right-[-6%] h-[560px] w-[560px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(138, 0, 33, 0.45) 0%, rgba(109, 0, 26, 0.2) 50%, transparent 74%)',
        }}
      />
      <div
        className="animate-aurora-3 absolute bottom-[-18%] left-[32%] h-[500px] w-[620px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(109, 0, 26, 0.48) 0%, rgba(138, 0, 33, 0.16) 52%, transparent 75%)',
        }}
      />

      {/* Layer 2: 48px Architectural Micro-Grid (faint white + deep burgundy) */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
            linear-gradient(to right, rgba(109, 0, 26, 0.12) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(109, 0, 26, 0.12) 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px, 48px 48px, 144px 144px, 144px 144px',
          maskImage:
            'radial-gradient(ellipse 92% 85% at 50% 35%, rgba(0,0,0,1) 45%, rgba(0,0,0,0.25) 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 92% 85% at 50% 35%, rgba(0,0,0,1) 45%, rgba(0,0,0,0.25) 100%)',
        }}
      />

      {/* Layer 3: Subtle Horizontal Crimson Shimmer Sweep */}
      <div
        className="animate-crimson-sweep absolute inset-x-0 top-0 h-[1px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(109, 0, 26, 0.35) 18%, rgba(255, 153, 172, 0.35) 50%, rgba(109, 0, 26, 0.35) 82%, transparent 100%)',
          boxShadow: '0 0 18px rgba(138, 0, 33, 0.45)',
        }}
      />

      {/* Layer 4: Slow-Rising Crimson & Faint White Micro-Embers Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
};

