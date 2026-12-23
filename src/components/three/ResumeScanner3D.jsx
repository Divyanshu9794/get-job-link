import { FileText, Sparkles, CheckCircle2 } from "lucide-react";

/**
 * Futuristic floating 3D document visualization with animated scanning beam.
 * Tied strictly to actual ATS processing state (no fabricated scores).
 */
export default function ResumeScanner3D({ scanning = false, score = null, statusLabel = "" }) {
  const hasScore = typeof score === "number" && !Number.isNaN(score);

  return (
    <div className="gjl-hero-surface relative overflow-hidden rounded-3xl border border-slate-700/60 p-6 text-white shadow-xl">
      <div className="pointer-events-none absolute inset-0 gjl-hero-grid opacity-45" aria-hidden="true" />
      <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
        {/* 3D Floating Document */}
        <div className="relative w-32 h-40 shrink-0 gjl-perspective" aria-hidden="true">
          <div
            className={`relative w-full h-full rounded-xl bg-white/10 border border-white/25 backdrop-blur-md p-3 shadow-2xl overflow-hidden ${
              scanning ? "gjl-float-a" : ""
            }`}
            style={{ transform: "rotateY(-14deg) rotateX(8deg)" }}
          >
            <div className="flex items-center gap-1.5 mb-3">
              <FileText className="w-4 h-4 text-cyan-300" />
              <div className="h-2 w-12 rounded-full bg-white/40" />
            </div>
            <div className="space-y-2">
              <div className="h-1.5 w-full rounded-full bg-white/25" />
              <div className="h-1.5 w-4/5 rounded-full bg-white/20" />
              <div className="h-1.5 w-full rounded-full bg-blue-300/35" />
              <div className="h-1.5 w-3/4 rounded-full bg-white/20" />
              <div className="h-1.5 w-5/6 rounded-full bg-violet-300/35" />
              <div className="h-1.5 w-2/3 rounded-full bg-white/20" />
            </div>

            {scanning && (
              <div className="pointer-events-none absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_18px_rgba(34,211,238,0.95)] gjl-scan-beam" />
            )}
          </div>
        </div>

        {/* Honest Processing State Copy */}
        <div className="flex-1 text-center sm:text-left space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            {hasScore ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Sparkles className="w-3.5 h-3.5" />}
            {scanning
              ? "Scanning Resume"
              : hasScore
              ? "Analysis Complete"
              : "3D Resume Intelligence Ready"}
          </span>
          <h3 className="text-lg sm:text-xl font-black tracking-tight">
            {scanning
              ? statusLabel || "Comparing your resume against the target job description..."
              : hasScore
              ? `Measured ATS Compatibility: ${score}%`
              : "Upload or paste your resume to inspect real keyword alignment"}
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed max-w-lg">
            Internal ATS scoring highlights real keyword gaps and section strength. It does not guarantee selection by an employer&apos;s applicant tracking system.
          </p>
        </div>
      </div>
    </div>
  );
}
