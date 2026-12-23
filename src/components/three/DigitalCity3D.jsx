import { useEffect, useRef, useState } from "react";

/**
 * Interactive 3D Digital Career City — zero-dependency real 3D perspective engine.
 * Renders:
 *  - A futuristic grid plane receding into atmospheric depth
 *  - 3D translucent skyscrapers with glowing cyan/blue/violet neon roof edges
 *  - A central rotating holographic GetJobLink octahedron core + twin orbital rings
 *  - Animated opportunity light particles travelling along curved paths between towers
 *  - Mouse-driven smooth camera orbit/parallax on desktop
 * Automatically throttles on mobile, pauses when hidden/offscreen, and respects prefers-reduced-motion.
 */
export default function DigitalCity3D({ className = "", compact = false }) {
  const containerRef = useRef(null);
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
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = null;
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let pointerX = 0;
    let pointerY = 0;
    let targetPX = 0;
    let targetPY = 0;
    let width = 800;
    let height = 500;
    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Build procedural 3D city towers in a ring around the central core
    const towerCount = isMobile ? 14 : compact ? 18 : 28;
    const towers = Array.from({ length: towerCount }, (_, i) => {
      const ring = i % 2 === 0 ? 1 : 1.58;
      const angle = (i / towerCount) * Math.PI * 2 + (i % 3) * 0.12;
      const radius = (compact ? 180 : 250) * ring + (i % 5) * 26;
      const w = 18 + (i % 4) * 8;
      const h = 55 + ((i * 37) % 130);
      const palette =
        i % 3 === 0
          ? { top: "rgba(34,211,238,0.9)", side: "rgba(14,116,144,0.22)", edge: "rgba(56,189,248,0.55)" }
          : i % 2 === 0
          ? { top: "rgba(96,165,250,0.9)", side: "rgba(37,99,235,0.22)", edge: "rgba(96,165,250,0.52)" }
          : { top: "rgba(167,139,250,0.9)", side: "rgba(109,40,217,0.22)", edge: "rgba(167,139,250,0.55)" };
      return {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        w,
        h,
        palette,
        phase: i * 0.5,
      };
    });

    // Build animated light beams jumping between towers and central hub
    const beamCount = isMobile ? 6 : 14;
    const beams = Array.from({ length: beamCount }, (_, i) => ({
      towerIdx: (i * 2) % towers.length,
      progress: Math.random(),
      speed: 0.004 + (i % 5) * 0.0014,
      color: i % 2 === 0 ? "56, 189, 248" : "192, 132, 252",
    }));

    // Real 3D perspective projection helper
    const fov = compact ? 520 : 620;
    const camY = -175;
    const camDist = compact ? 520 : 580;

    const project = (x, y, z, yaw, pitch) => {
      // Rotate around Y (yaw)
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      // Rotate around X (pitch)
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const y2 = (y - camY) * cosP - z1 * sinP;
      const z2 = (y - camY) * sinP + z1 * cosP + camDist;

      if (z2 < 20) return null;
      const scale = fov / z2;
      return {
        sx: width * 0.5 + x1 * scale,
        sy: height * 0.54 + y2 * scale,
        scale,
        depth: z2,
      };
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.02 }
    );
    observer.observe(container);

    const handleVisibility = () => {
      isTabVisible = !document.hidden;
    };

    const handlePointerMove = (e) => {
      if (isMobile) return;
      targetPX = (e.clientX / window.innerWidth - 0.5) * 0.42;
      targetPY = (e.clientY / window.innerHeight - 0.5) * 0.16;
    };

    let t = 0;
    const draw = () => {
      if (isVisible && isTabVisible) {
        t += 0.006;
        pointerX += (targetPX - pointerX) * 0.04;
        pointerY += (targetPY - pointerY) * 0.04;

        const yaw = t * 0.28 + pointerX;
        const pitch = 0.28 + pointerY;

        ctx.clearRect(0, 0, width, height);

        // 1. Subtle 3D perspective floor grid
        ctx.strokeStyle = "rgba(56, 189, 248, 0.11)";
        ctx.lineWidth = 0.8;
        const gridExtent = 520;
        const gridStep = 104;
        for (let g = -gridExtent; g <= gridExtent; g += gridStep) {
          const p1 = project(g, 0, -gridExtent, yaw, pitch);
          const p2 = project(g, 0, gridExtent, yaw, pitch);
          if (p1 && p2) {
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            ctx.stroke();
          }
          const q1 = project(-gridExtent, 0, g, yaw, pitch);
          const q2 = project(gridExtent, 0, g, yaw, pitch);
          if (q1 && q2) {
            ctx.beginPath();
            ctx.moveTo(q1.sx, q1.sy);
            ctx.lineTo(q2.sx, q2.sy);
            ctx.stroke();
          }
        }

        // 2. Sort towers back-to-front by center depth
        const sortedTowers = towers
          .map((tw) => {
            const c = project(tw.x, -tw.h * 0.5, tw.z, yaw, pitch);
            return { tw, depth: c ? c.depth : 9999 };
          })
          .sort((a, b) => b.depth - a.depth);

        for (const { tw } of sortedTowers) {
          const hw = tw.w * 0.5;
          const b0 = project(tw.x - hw, 0, tw.z - hw, yaw, pitch);
          const b1 = project(tw.x + hw, 0, tw.z - hw, yaw, pitch);
          const b2 = project(tw.x + hw, 0, tw.z + hw, yaw, pitch);
          const b3 = project(tw.x - hw, 0, tw.z + hw, yaw, pitch);

          const pulseH = tw.h + Math.sin(t * 2 + tw.phase) * 5;
          const t0 = project(tw.x - hw, -pulseH, tw.z - hw, yaw, pitch);
          const t1 = project(tw.x + hw, -pulseH, tw.z - hw, yaw, pitch);
          const t2 = project(tw.x + hw, -pulseH, tw.z + hw, yaw, pitch);
          const t3 = project(tw.x - hw, -pulseH, tw.z + hw, yaw, pitch);

          if (!b0 || !b1 || !b2 || !b3 || !t0 || !t1 || !t2 || !t3) continue;

          // Glass side faces
          const faces = [
            [b0, b1, t1, t0],
            [b1, b2, t2, t1],
            [b2, b3, t3, t2],
            [b3, b0, t0, t3],
          ];
          ctx.fillStyle = tw.palette.side;
          ctx.strokeStyle = tw.palette.edge;
          ctx.lineWidth = 0.7;
          for (const f of faces) {
            ctx.beginPath();
            ctx.moveTo(f[0].sx, f[0].sy);
            ctx.lineTo(f[1].sx, f[1].sy);
            ctx.lineTo(f[2].sx, f[2].sy);
            ctx.lineTo(f[3].sx, f[3].sy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Glowing roof cap
          ctx.fillStyle = tw.palette.top;
          ctx.globalAlpha = 0.34;
          ctx.beginPath();
          ctx.moveTo(t0.sx, t0.sy);
          ctx.lineTo(t1.sx, t1.sy);
          ctx.lineTo(t2.sx, t2.sy);
          ctx.lineTo(t3.sx, t3.sy);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // 3. Central glowing GetJobLink Career Core (rotating octahedron + twin orbital rings)
        const coreY = -98 + Math.sin(t * 2.2) * 8;
        const cr = 30;
        const ca = t * 1.4;
        const coreVerts = [
          project(0, coreY - cr * 1.25, 0, yaw, pitch),
          project(Math.cos(ca) * cr, coreY, Math.sin(ca) * cr, yaw, pitch),
          project(-Math.sin(ca) * cr, coreY, Math.cos(ca) * cr, yaw, pitch),
          project(-Math.cos(ca) * cr, coreY, -Math.sin(ca) * cr, yaw, pitch),
          project(Math.sin(ca) * cr, coreY, -Math.cos(ca) * cr, yaw, pitch),
          project(0, coreY + cr * 1.25, 0, yaw, pitch),
        ];

        const centerP = project(0, coreY, 0, yaw, pitch);
        if (centerP) {
          const glow = ctx.createRadialGradient(
            centerP.sx,
            centerP.sy,
            4,
            centerP.sx,
            centerP.sy,
            78 * centerP.scale
          );
          glow.addColorStop(0, "rgba(56, 189, 248, 0.55)");
          glow.addColorStop(0.5, "rgba(124, 58, 237, 0.22)");
          glow.addColorStop(1, "rgba(124, 58, 237, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(centerP.sx, centerP.sy, 78 * centerP.scale, 0, Math.PI * 2);
          ctx.fill();
        }

        if (coreVerts.every(Boolean)) {
          ctx.strokeStyle = "rgba(125, 211, 252, 0.9)";
          ctx.lineWidth = 1.2;
          const ring = [1, 2, 3, 4];
          for (let i = 0; i < ring.length; i++) {
            const curr = coreVerts[ring[i]];
            const next = coreVerts[ring[(i + 1) % ring.length]];
            ctx.beginPath();
            ctx.moveTo(coreVerts[0].sx, coreVerts[0].sy);
            ctx.lineTo(curr.sx, curr.sy);
            ctx.lineTo(coreVerts[5].sx, coreVerts[5].sy);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(curr.sx, curr.sy);
            ctx.lineTo(next.sx, next.sy);
            ctx.stroke();
          }
        }

        // Orbital ring around core
        ctx.strokeStyle = "rgba(167, 139, 250, 0.45)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        const ringSteps = 40;
        for (let s = 0; s <= ringSteps; s++) {
          const ang = (s / ringSteps) * Math.PI * 2;
          const rx = Math.cos(ang) * 78;
          const rz = Math.sin(ang) * 78;
          const ry = coreY + Math.sin(ang + t * 2) * 18;
          const p = project(rx, ry, rz, yaw, pitch);
          if (!p) continue;
          if (s === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.stroke();

        // 4. Opportunity data beams from towers to central core
        for (const b of beams) {
          b.progress = (b.progress + b.speed) % 1;
          const tw = towers[b.towerIdx];
          const p = b.progress;
          const lx = tw.x * (1 - p);
          const lz = tw.z * (1 - p);
          const ly = (-tw.h) * (1 - p) + coreY * p - Math.sin(p * Math.PI) * 42;
          const proj = project(lx, ly, lz, yaw, pitch);
          if (!proj) continue;
          ctx.fillStyle = `rgba(${b.color}, ${Math.sin(p * Math.PI).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(proj.sx, proj.sy, 2.2 + proj.scale * 1.4, 0, Math.PI * 2);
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
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [reducedMotion, compact]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none relative w-full h-full overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {!reducedMotion && (
        <canvas ref={canvasRef} className="w-full h-full block opacity-75" />
      )}
    </div>
  );
}
