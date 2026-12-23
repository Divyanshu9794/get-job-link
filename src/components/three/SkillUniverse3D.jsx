import { useMemo, useState } from "react";
import { Sparkles, CheckCircle2, Layers } from "lucide-react";

/**
 * Interactive 3D Skill Universe visualization backed strictly by real skills
 * from a job listing or candidate profile.
 */
export default function SkillUniverse3D({
  roleTitle = "Target Role",
  skills = [],
  matchedSkills = [],
}) {
  const [selectedSkill, setSelectedSkill] = useState(null);

  const normalizedMatched = useMemo(
    () => new Set(matchedSkills.map((s) => String(s || "").trim().toLowerCase())),
    [matchedSkills]
  );

  const nodes = useMemo(() => {
    const clean = [];
    const seen = new Set();
    const rawList = Array.isArray(skills)
      ? skills
      : typeof skills === "string"
      ? skills.split(",")
      : [];
    for (const item of rawList) {
      const label = String(item || "").trim();
      const key = label.toLowerCase();
      if (!label || label.length > 26 || seen.has(key)) continue;
      seen.add(key);
      clean.push(label);
      if (clean.length >= 10) break;
    }

    return clean.map((label, idx) => {
      const angle = (idx / Math.max(1, clean.length)) * Math.PI * 2 - Math.PI / 2;
      const radius = idx % 2 === 0 ? 39 : 27;
      return {
        label,
        x: 50 + Math.cos(angle) * radius,
        y: 50 + Math.sin(angle) * radius,
        matched: normalizedMatched.has(label.toLowerCase()),
      };
    });
  }, [skills, normalizedMatched]);

  if (nodes.length === 0) return null;

  return (
    <div className="gjl-hero-surface relative overflow-hidden rounded-3xl border border-slate-700/60 p-5 sm:p-6 text-white shadow-xl">
      <div className="pointer-events-none absolute inset-0 gjl-hero-grid opacity-45" aria-hidden="true" />
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* Orbital Skill Map */}
        <div className="md:col-span-7">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" /> 3D Skill Universe
            </span>
            <span className="text-[11px] text-slate-300">{nodes.length} verified skill nodes</span>
          </div>

          <div
            className="relative w-full aspect-square max-w-[300px] mx-auto gjl-perspective"
            role="group"
            aria-label={`Skill ecosystem for ${roleTitle}`}
          >
            <div
              className="relative w-full h-full rounded-full border border-violet-400/25 bg-slate-950/35"
              style={{ transform: "rotateX(14deg)" }}
            >
              <div className="absolute inset-[18%] rounded-full border border-cyan-400/20" />
              <div className="absolute inset-[34%] rounded-full border border-blue-400/25" />

              {/* Center role node */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 border border-cyan-300/60 shadow-lg shadow-blue-500/40 text-center max-w-[110px]">
                <Layers className="w-3.5 h-3.5 mx-auto mb-0.5 text-cyan-200" />
                <p className="text-[10px] font-black leading-tight line-clamp-2">{roleTitle}</p>
              </div>

              {/* Orbiting skill nodes */}
              {nodes.map((n) => {
                const active = selectedSkill === n.label;
                return (
                  <button
                    key={n.label}
                    type="button"
                    onClick={() => setSelectedSkill(active ? null : n.label)}
                    style={{ left: `${n.x}%`, top: `${n.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap shadow-md ${
                      n.matched
                        ? "bg-emerald-500/25 border-emerald-400/70 text-emerald-200"
                        : active
                        ? "bg-cyan-500/35 border-cyan-300 text-white scale-110 z-20"
                        : "gjl-glass text-blue-100 hover:bg-white/20 hover:scale-105 z-10"
                    }`}
                    aria-pressed={active}
                  >
                    {n.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Accessible Skill List Legend */}
        <div className="md:col-span-5 space-y-3">
          <h3 className="text-sm font-black text-white">Required Skills Ecosystem</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {selectedSkill
              ? `Selected skill: ${selectedSkill}. Prepare concrete project examples showing how you used it in production.`
              : "Tap any node to inspect the core competencies listed for this role."}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {nodes.map((n) => (
              <span
                key={n.label}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                  n.matched
                    ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                    : "bg-white/10 border-white/15 text-blue-100"
                }`}
              >
                {n.matched && <CheckCircle2 className="w-3 h-3" />}
                {n.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
