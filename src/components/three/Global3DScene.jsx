import { useEffect, useRef, useState } from "react";

/**
 * Shared global ambient 3D-projected constellation & depth particle canvas.
 * Mounted ONCE in App.jsx behind all routes so the entire site shares one
 * cohesive spatial 3D visual environment with zero WebGL context bloat.
 */
export default function Global3DScene() {
  const canvasRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = null;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let pointerX = 0;
    let pointerY = 0;
    let targetPX = 0;
    let targetPY = 0;
    let isTabVisible = !document.hidden;
    const isMobile = width < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const count = isMobile ? 16 : 38;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Create particles in pseudo-3D space (x, y, z)
    const nodes = Array.from({ length: count }, (_, i) => ({
      x: (Math.random() - 0.5) * width * 1.15,
      y: (Math.random() - 0.5) * height * 1.15,
      z: 0.25 + Math.random() * 0.95,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.18,
      color: i % 3 === 0 ? "56, 189, 248" : i % 2 === 0 ? "96, 165, 250" : "167, 139, 250",
    }));

    const handlePointerMove = (e) => {
      if (isMobile) return;
      targetPX = (e.clientX / width - 0.5) * 42;
      targetPY = (e.clientY / height - 0.5) * 32;
    };

    const handleVisibility = () => {
      isTabVisible = !document.hidden;
    };

    const isDark = () => document.documentElement.classList.contains("dark");

    const draw = () => {
      if (isTabVisible) {
        pointerX += (targetPX - pointerX) * 0.04;
        pointerY += (targetPY - pointerY) * 0.04;
        ctx.clearRect(0, 0, width, height);

        const dark = isDark();
        const cx = width * 0.5;
        const cy = height * 0.5;
        const linkAlpha = dark ? 0.16 : 0.09;
        const nodeAlpha = dark ? 0.55 : 0.28;

        const projected = nodes.map((n) => {
          n.x += n.vx * n.z;
          n.y += n.vy * n.z;
          const halfW = width * 0.6;
          const halfH = height * 0.6;
          if (n.x > halfW) n.x = -halfW;
          if (n.x < -halfW) n.x = halfW;
          if (n.y > halfH) n.y = -halfH;
          if (n.y < -halfH) n.y = halfH;

          return {
            sx: cx + n.x + pointerX * n.z,
            sy: cy + n.y + pointerY * n.z,
            r: 1.1 + n.z * 1.9,
            z: n.z,
            color: n.color,
          };
        });

        // Draw subtle depth connections
        const maxDist = isMobile ? 110 : 155;
        for (let i = 0; i < projected.length; i++) {
          const a = projected[i];
          for (let j = i + 1; j < projected.length; j++) {
            const b = projected[j];
            const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
            if (dist < maxDist) {
              const alpha = (1 - dist / maxDist) * linkAlpha;
              ctx.strokeStyle = `rgba(99, 102, 241, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(a.sx, a.sy);
              ctx.lineTo(b.sx, b.sy);
              ctx.stroke();
            }
          }
        }

        // Draw nodes
        for (const p of projected) {
          ctx.fillStyle = `rgba(${p.color}, ${(nodeAlpha * p.z).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    rafId = requestAnimationFrame(draw);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [reducedMotion]);

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      {/* Ambient spatial lighting orbs */}
      <div className="absolute -top-40 -left-32 w-[480px] h-[480px] rounded-full bg-blue-600/12 dark:bg-blue-600/18 blur-[110px]" />
      <div className="absolute top-1/4 -right-40 w-[520px] h-[520px] rounded-full bg-violet-600/10 dark:bg-violet-600/16 blur-[120px]" />
      <div className="absolute bottom-[-120px] left-1/3 w-[440px] h-[440px] rounded-full bg-cyan-500/8 dark:bg-cyan-500/12 blur-[110px]" />
      {!reducedMotion && (
        <canvas ref={canvasRef} className="w-full h-full block" />
      )}
    </div>
  );
}
