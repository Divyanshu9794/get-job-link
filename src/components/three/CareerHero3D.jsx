import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  MapPin,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  Globe,
  Cpu,
  ArrowUpRight,
} from "lucide-react";
import {
  getCompanyColor,
  getCompanyInitials,
  isRemoteJob,
  matchesExperienceFilter,
} from "../../utils/jobClassification";

/**
 * Interactive 3D Career Dashboard visual for the GetJobLink 2.0 hero.
 * - Uses GPU-accelerated CSS 3D transforms + lightweight Canvas 2D node network (no heavy WebGL bloat).
 * - Automatically pauses canvas animation when scrolled out of view.
 * - Respects prefers-reduced-motion and renders a clean static fallback on mobile / reduced-motion.
 * - Displays REAL active jobs & live stats passed from Firestore/snapshot (zero fabricated metrics).
 */
export default function CareerHero3D({ jobs = [], totalActive = 0 }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  // Detect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  // Derive real showcase cards & skill metrics from loaded active jobs
  const showcase = useMemo(() => {
    const safeJobs = Array.isArray(jobs) ? jobs : [];
    const featured = safeJobs.slice(0, 3);
    const remoteCount = safeJobs.filter((j) => isRemoteJob(j)).length;
    const fresherCount = safeJobs.filter((j) => matchesExperienceFilter(j.experience, "fresher")).length;

    const skillCounts = new Map();
    for (const j of safeJobs) {
      const list = Array.isArray(j.skills)
        ? j.skills
        : typeof j.skills === "string"
        ? j.skills.split(",")
        : [];
      for (const raw of list) {
        const clean = String(raw || "").trim();
        if (clean.length < 2 || clean.length > 22) continue;
        skillCounts.set(clean, (skillCounts.get(clean) || 0) + 1);
      }
    }
    const topSkills = Array.from(skillCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }));

    return {
      featured,
      remoteCount,
      fresherCount,
      topSkills,
    };
  }, [jobs]);

  // Ambient connected node network canvas (pauses outside viewport)
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = null;
    let isVisible = true;
    const nodeCount = window.innerWidth < 768 ? 14 : 26;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const width = () => container.getBoundingClientRect().width || 400;
    const height = () => container.getBoundingClientRect().height || 360;

    const nodes = Array.from({ length: nodeCount }, (_, i) => ({
      x: Math.random() * width(),
      y: Math.random() * height(),
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1.5 + (i % 3) * 0.7,
      hue: i % 2 === 0 ? "96, 165, 250" : "167, 139, 250",
    }));

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const draw = () => {
      if (isVisible) {
        const w = width();
        const h = height();
        ctx.clearRect(0, 0, w, h);

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > w) n.vx *= -1;
          if (n.y < 0 || n.y > h) n.vy *= -1;

          for (let j = i + 1; j < nodes.length; j++) {
            const m = nodes[j];
            const dx = n.x - m.x;
            const dy = n.y - m.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 115) {
              ctx.strokeStyle = `rgba(129, 140, 248, ${(1 - dist / 115) * 0.24})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(m.x, m.y);
              ctx.stroke();
            }
          }

          ctx.fillStyle = `rgba(${n.hue}, 0.8)`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    window.addEventListener("resize", resize);
    rafId = requestAnimationFrame(draw);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [reducedMotion]);

  const handlePointerMove = (e) => {
    if (reducedMotion || window.innerWidth < 1024 || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-py * 8).toFixed(2)),
      rotateY: Number((px * 10).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0 });
  };

  const topCard = showcase.featured[0];
  const sideCard = showcase.featured[1];
  const bottomCard = showcase.featured[2];

  return (
    <div
      ref={containerRef}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      className="relative w-full min-h-[340px] lg:min-h-[390px] gjl-perspective select-none"
      aria-label="Interactive 3D career dashboard preview"
    >
      {/* Ambient Canvas Nodes */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full rounded-3xl opacity-80"
        aria-hidden="true"
      />

      {/* Ambient Glow Orb */}
      <div
        className="pointer-events-none absolute -inset-6 rounded-full bg-gradient-to-tr from-blue-600/20 via-violet-600/20 to-cyan-400/10 blur-3xl gjl-glow-pulse"
        aria-hidden="true"
      />

      {/* 3D Scene Stage */}
      <div
        className="relative z-10 w-full h-full flex flex-col justify-center gap-3.5 transition-transform duration-300 ease-out gjl-preserve-3d"
        style={{
          transform: reducedMotion
            ? "none"
            : `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
        }}
      >
        {/* Main Glass Career Intelligence Console */}
        <div
          className="gjl-glass rounded-2xl p-4 sm:p-5 shadow-2xl shadow-blue-950/50 text-white"
          style={{ transform: reducedMotion ? "none" : "translateZ(26px)" }}
        >
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                <Cpu className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-xs font-bold text-white leading-tight">Live Hiring Intelligence</p>
                <p className="text-[11px] text-blue-200/80">Real verified openings · Direct ATS</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE
            </span>
          </div>

          {/* Real Metrics Row */}
          <div className="grid grid-cols-3 gap-2.5 mb-4">
            <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Active</p>
              <p className="text-lg sm:text-xl font-black text-white mt-0.5">
                {totalActive > 0 ? totalActive.toLocaleString("en-IN") : "—"}
              </p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Remote</p>
              <p className="text-lg sm:text-xl font-black text-cyan-300 mt-0.5">
                {showcase.remoteCount > 0 ? showcase.remoteCount : "—"}
              </p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Fresher</p>
              <p className="text-lg sm:text-xl font-black text-violet-300 mt-0.5">
                {showcase.fresherCount > 0 ? showcase.fresherCount : "—"}
              </p>
            </div>
          </div>

          {/* Top Live Skills Pills */}
          {showcase.topSkills.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-wider text-blue-200/80 font-bold flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> In-demand right now
              </p>
              <div className="flex flex-wrap gap-1.5">
                {showcase.topSkills.map((sk) => (
                  <Link
                    key={sk.name}
                    to={`/jobs/india?q=${encodeURIComponent(sk.name)}`}
                    className="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 border border-blue-400/25 text-[11px] font-semibold text-blue-100 transition-colors"
                  >
                    {sk.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Floating Live Job Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {topCard && (
            <Link
              to={`/job/${topCard.id}`}
              className={`group gjl-glass rounded-2xl p-3.5 hover:bg-white/10 transition-all shadow-xl shadow-slate-950/40 ${
                reducedMotion ? "" : "gjl-float-a"
              }`}
              style={{ transform: reducedMotion ? "none" : "translateZ(42px)" }}
            >
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                    getCompanyColor(topCard.company).bg
                  } ${getCompanyColor(topCard.company).text}`}
                >
                  {getCompanyInitials(topCard.company)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate group-hover:text-blue-300 transition-colors">
                    {topCard.title}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">{topCard.company}</p>
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-blue-200/80">
                    <span className="inline-flex items-center gap-0.5 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {topCard.location || "India"}
                    </span>
                    <ArrowUpRight className="w-3 h-3 ml-auto shrink-0 opacity-70 group-hover:opacity-100" />
                  </div>
                </div>
              </div>
            </Link>
          )}

          {sideCard && (
            <Link
              to={`/job/${sideCard.id}`}
              className={`group gjl-glass rounded-2xl p-3.5 hover:bg-white/10 transition-all shadow-xl shadow-slate-950/40 ${
                reducedMotion ? "" : "gjl-float-b"
              }`}
              style={{ transform: reducedMotion ? "none" : "translateZ(34px)" }}
            >
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                    getCompanyColor(sideCard.company).bg
                  } ${getCompanyColor(sideCard.company).text}`}
                >
                  {getCompanyInitials(sideCard.company)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate group-hover:text-violet-300 transition-colors">
                    {sideCard.title}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">{sideCard.company}</p>
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-violet-200/80">
                    <span className="inline-flex items-center gap-0.5 truncate">
                      {isRemoteJob(sideCard) ? (
                        <>
                          <Globe className="w-3 h-3 shrink-0" /> Remote
                        </>
                      ) : (
                        <>
                          <Briefcase className="w-3 h-3 shrink-0" /> Verified ATS
                        </>
                      )}
                    </span>
                    <ArrowUpRight className="w-3 h-3 ml-auto shrink-0 opacity-70 group-hover:opacity-100" />
                  </div>
                </div>
              </div>
            </Link>
          )}
        </div>

        {/* Bottom Verification Pill */}
        {bottomCard && (
          <Link
            to="/hiring-radar"
            className="hidden sm:flex items-center justify-between gjl-glass rounded-xl px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/10 transition-colors"
            style={{ transform: reducedMotion ? "none" : "translateZ(20px)" }}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">
                Latest verified: <strong className="text-white">{bottomCard.company}</strong> ·{" "}
                {bottomCard.title}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-blue-300 font-bold shrink-0 ml-2">
              <Sparkles className="w-3 h-3" /> Radar
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}
