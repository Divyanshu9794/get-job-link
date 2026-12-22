import { ExternalLink, BookOpen, Hammer, CheckCircle2, Clock, Circle, Info } from "lucide-react";
import { SKILL_PROGRESS_STATUSES } from "../../utils/careerCompanionEngine";

const LEVEL_STYLES = {
  Beginner: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  Intermediate: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  Advanced: "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800",
};

export default function SkillGapRoadmapSection({
  roadmapItems = [],
  onUpdateStatus,
  updatingSkillId = null,
}) {
  const completedCount = roadmapItems.filter((item) => item.status === "completed").length;
  const learningCount = roadmapItems.filter((item) => item.status === "learning").length;
  const progressPercent =
    roadmapItems.length > 0 ? Math.round((completedCount / roadmapItems.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Actionable Learning Plan
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
              Skill Gap Roadmap (Ordered Beginner → Advanced)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Built from missing skills detected across your JobFit analyses and target role profile, paired with verified free documentation and hands-on practice projects.
            </p>
          </div>

          <div className="flex items-center space-x-3 shrink-0 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-xs">
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-400">Learning</span>
              <span className="font-black text-amber-600 dark:text-amber-400 text-base">{learningCount}</span>
            </div>
            <div className="h-7 w-px bg-slate-200 dark:bg-slate-700" />
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-400">Completed</span>
              <span className="font-black text-emerald-600 dark:text-emerald-400 text-base">
                {completedCount}/{roadmapItems.length} ({progressPercent}%)
              </span>
            </div>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex items-start space-x-2 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 rounded-xl px-3 py-2">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-500" />
          <span>
            Marking a resource as &ldquo;Completed&rdquo; tracks your self-study progress only — it does not generate certifications or represent formal employer verification of mastery.
          </span>
        </div>
      </div>

      {roadmapItems.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Run a JobFit check on any job listing to generate a customized learning roadmap from missing skills.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {roadmapItems.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="w-7 h-7 rounded-xl bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                    {item.order}
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    {item.skill}
                  </h3>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                      LEVEL_STYLES[item.level] || LEVEL_STYLES.Intermediate
                    }`}
                  >
                    {item.level}
                  </span>
                </div>

                {/* Progress Status Controls */}
                <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1 self-start sm:self-auto">
                  {SKILL_PROGRESS_STATUSES.map((st) => {
                    const active = item.status === st.id;
                    const Icon =
                      st.id === "completed" ? CheckCircle2 : st.id === "learning" ? Clock : Circle;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={updatingSkillId === item.id}
                        onClick={() => onUpdateStatus?.(item, st.id)}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                          active
                            ? st.id === "completed"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : st.id === "learning"
                              ? "bg-blue-600 text-white shadow-xs"
                              : "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 rounded-2xl p-3.5 space-y-2">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center space-x-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Free Verified Resources</span>
                  </span>
                  <div className="space-y-1.5">
                    {item.resources.map((res) => (
                      <a
                        key={res.url}
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-slate-800 dark:text-slate-200 transition-colors"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold block truncate">{res.title}</span>
                          <span className="text-[10px] text-slate-400">{res.provider}</span>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 rounded-2xl p-3.5 space-y-2">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center space-x-1.5">
                    <Hammer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Suggested Practice Project</span>
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.practiceProject}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
