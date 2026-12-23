import { Bookmark, Send, Code2, MessageSquare, Trophy, ArrowRight } from "lucide-react";

const STAGES = [
  { key: "Saved", label: "Saved", icon: Bookmark, color: "from-slate-500 to-slate-700" },
  { key: "Applied", label: "Applied", icon: Send, color: "from-blue-500 to-blue-700" },
  { key: "OA / Assessment", label: "Assessment", icon: Code2, color: "from-violet-500 to-purple-700" },
  { key: "Interview", label: "Interview", icon: MessageSquare, color: "from-amber-500 to-orange-600" },
  { key: "Offer", label: "Offer", icon: Trophy, color: "from-emerald-500 to-teal-600" },
];

/**
 * Spatial 3D Application Journey pipeline showing real stage counts.
 */
export default function ApplicationJourney3D({ summary = {}, onSelectStage }) {
  const total = Object.values(summary).reduce((acc, v) => acc + (Number(v) || 0), 0);

  return (
    <div className="gjl-hero-surface relative overflow-hidden rounded-3xl border border-slate-700/60 p-5 sm:p-6 text-white shadow-xl">
      <div className="pointer-events-none absolute inset-0 gjl-hero-grid opacity-45" aria-hidden="true" />
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2 mb-4">
          <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            3D Application Journey
          </p>
          <span className="text-[11px] text-slate-300">
            {total} tracked {total === 1 ? "application" : "applications"}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 gjl-perspective">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const count = Number(summary[stage.key] || summary[stage.label] || 0);
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => onSelectStage?.(stage.key)}
                className="group relative gjl-glass rounded-2xl p-3.5 text-left hover:bg-white/15 hover:-translate-y-1 transition-all cursor-pointer"
                style={{ transform: "translateZ(12px)" }}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-8 h-8 rounded-xl bg-gradient-to-br ${stage.color} flex items-center justify-center shadow-md`}
                  >
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  {idx < STAGES.length - 1 && (
                    <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-300 transition-colors" />
                  )}
                </div>
                <p className="text-2xl font-black text-white leading-none">{count}</p>
                <p className="text-[11px] font-semibold text-slate-300 mt-1 truncate">
                  {stage.label}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
