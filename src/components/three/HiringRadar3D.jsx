import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Radio, ArrowRight, Building2, Zap } from "lucide-react";
import { getCompanyColor, getCompanyInitials } from "../../utils/jobClassification";

/**
 * Interactive orbital 3D Hiring Radar visualization backed strictly by real
 * aggregated company data from processHiringRadarData.
 * Includes an accessible selection panel showing active openings for the clicked node.
 */
export default function HiringRadar3D({ companies = [] }) {
  const topNodes = useMemo(() => {
    const safe = Array.isArray(companies) ? companies.slice(0, 8) : [];
    const maxJobs = Math.max(1, ...safe.map((c) => c.activeJobsCount || 1));

    return safe.map((company, idx) => {
      const count = company.activeJobsCount || 1;
      const ratio = count / maxJobs;
      // Place higher-volume companies closer to the radar center
      const ringRadius = idx < 3 ? 25 : 40;
      const angle = (idx / Math.max(1, safe.length)) * Math.PI * 2 - Math.PI / 2;
      const x = 50 + Math.cos(angle) * ringRadius;
      const y = 50 + Math.sin(angle) * ringRadius;
      return {
        ...company,
        x,
        y,
        size: 36 + Math.round(ratio * 18),
      };
    });
  }, [companies]);

  const [selectedSlug, setSelectedSlug] = useState(null);
  const selected = topNodes.find((n) => (n.slug || n.companyName) === selectedSlug) || topNodes[0] || null;

  if (topNodes.length === 0) {
    return null;
  }

  return (
    <div className="gjl-hero-surface relative overflow-hidden rounded-3xl border border-slate-700/60 p-5 sm:p-7 text-white shadow-2xl shadow-blue-950/30">
      <div className="pointer-events-none absolute inset-0 gjl-hero-grid opacity-55" aria-hidden="true" />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Orbital Radar Stage */}
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Radio className="w-3.5 h-3.5 animate-pulse" /> Interactive 3D Radar
            </span>
            <span className="text-[11px] text-slate-300">Select a company node</span>
          </div>

          <div
            className="relative w-full aspect-square max-w-[380px] mx-auto gjl-perspective"
            role="group"
            aria-label="Interactive orbital radar of companies actively hiring"
          >
            {/* Tilted 3D Radar Disc */}
            <div
              className="relative w-full h-full rounded-full border border-blue-400/25 bg-slate-950/40 shadow-inner"
              style={{ transform: "rotateX(18deg)" }}
            >
              {/* Concentric rings */}
              <div className="absolute inset-[14%] rounded-full border border-blue-400/20" />
              <div className="absolute inset-[30%] rounded-full border border-violet-400/25" />
              <div className="absolute inset-[46%] rounded-full border border-cyan-400/35" />

              {/* Animated radar sweep */}
              <div
                className="pointer-events-none absolute inset-0 rounded-full opacity-35 gjl-radar-sweep"
                aria-hidden="true"
              />

              {/* Crosshair */}
              <div className="absolute inset-x-0 top-1/2 h-px bg-blue-400/15" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-blue-400/15" />

              {/* Center beacon */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gradient-to-br from-blue-400 to-violet-500 shadow-lg shadow-blue-500/60" />

              {/* Real Company Nodes */}
              {topNodes.map((node) => {
                const key = node.slug || node.companyName;
                const isSelected = selected && (selected.slug || selected.companyName) === key;
                const colors = getCompanyColor(node.companyName);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedSlug(key)}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                      width: `${node.size}px`,
                      height: `${node.size}px`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center font-black text-[11px] border-2 transition-all cursor-pointer shadow-lg ${
                      colors.bg
                    } ${colors.text} ${
                      isSelected
                        ? "border-cyan-300 scale-115 ring-4 ring-cyan-400/30 z-20"
                        : "border-white/40 hover:scale-110 z-10"
                    }`}
                    title={`${node.companyName} (${node.activeJobsCount} openings)`}
                    aria-label={`${node.companyName}: ${node.activeJobsCount} active openings`}
                    aria-pressed={isSelected}
                  >
                    {getCompanyInitials(node.companyName)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Company Spatial Inspector */}
        <div className="lg:col-span-5">
          {selected && (
            <div className="gjl-glass rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                      getCompanyColor(selected.companyName).bg
                    } ${getCompanyColor(selected.companyName).text}`}
                  >
                    {getCompanyInitials(selected.companyName)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-black text-white truncate">
                      {selected.companyName}
                    </h3>
                    <p className="text-xs text-blue-200 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      {selected.activeJobsCount} active{" "}
                      {selected.activeJobsCount === 1 ? "opening" : "openings"}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-300 shrink-0">
                  <Zap className="w-3 h-3" /> Active
                </span>
              </div>

              {Array.isArray(selected.topSkills) && selected.topSkills.length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    Detected Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.topSkills.slice(0, 6).map((sk) => (
                      <span
                        key={sk}
                        className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(selected.recentJobs) && selected.recentJobs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                    Recent Openings
                  </p>
                  {selected.recentJobs.slice(0, 3).map((job) => (
                    <Link
                      key={job.id}
                      to={`/job/${job.id}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs transition-colors"
                    >
                      <span className="truncate font-semibold text-white">{job.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    </Link>
                  ))}
                </div>
              )}

              <Link
                to={`/companies/${
                  selected.slug ||
                  encodeURIComponent(selected.companyName.toLowerCase().replace(/\s+/g, "-"))
                }`}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all"
              >
                Explore Company Intelligence <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
