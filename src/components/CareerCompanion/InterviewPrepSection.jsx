import { useState, useMemo } from "react";
import {
  Cpu,
  MessageSquare,
  Code2,
  Layers,
  Users,
  CheckSquare,
  Square,
  AlertCircle,
  Briefcase,
} from "lucide-react";
import { generateInterviewPrepKit } from "../../utils/careerCompanionEngine";

export default function InterviewPrepSection({
  selectedJob = null,
  availableJobs = [],
  onSelectJob,
}) {
  const [checkedSteps, setCheckedSteps] = useState({});

  const prepKit = useMemo(
    () => (selectedJob ? generateInterviewPrepKit(selectedJob) : null),
    [selectedJob]
  );

  const toggleChecklist = (idx) => {
    const key = `${selectedJob?.id || "default"}_${idx}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-5">
      {/* Selector Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              JD-Driven Prep Kit
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
              Interview Preparation Kit
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Structured technical, coding, system design, and behavioral topics tailored to the job description you select.
            </p>
          </div>

          {availableJobs.length > 0 && (
            <div className="w-full md:w-80">
              <label
                htmlFor="interview-prep-job-select"
                className="text-[10px] font-bold uppercase text-slate-400 block mb-1"
              >
                Select Job to Prepare For
              </label>
              <select
                id="interview-prep-job-select"
                value={selectedJob?.id || ""}
                onChange={(e) => {
                  const found = availableJobs.find((j) => j.id === e.target.value);
                  if (found) onSelectJob?.(found);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} — {j.company}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {prepKit && (
          <div className="flex items-start space-x-2 text-[11px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{prepKit.disclaimer}</span>
          </div>
        )}
      </div>

      {!prepKit ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
          <Briefcase className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">
            Select or save a job listing to generate an Interview Preparation Kit.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Technical Topics & Role Questions */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4">
            <div className="space-y-2">
              <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-2 text-sm">
                <Cpu className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Technical Topics ({prepKit.company})</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {prepKit.technicalTopics.map((topic) => (
                  <span
                    key={topic}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-semibold"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-2 text-sm">
                <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Role-Specific Practice Questions</span>
              </span>
              <ul className="space-y-2 text-slate-700 dark:text-slate-300">
                {prepKit.roleQuestions.map((q, i) => (
                  <li
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 leading-relaxed"
                  >
                    {q}
                  </li>
                ))}
              </ul>
            </div>

            {prepKit.jsReactNodeTopics.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-2 text-sm">
                  <Code2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>JavaScript / React / Node.js Focus Areas</span>
                </span>
                <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                  {prepKit.jsReactNodeTopics.map((item, i) => (
                    <li key={i} className="leading-relaxed">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* DSA, System Design, Behavioral & Checklist */}
          <div className="space-y-5">
            {(prepKit.dsaRecommendations.length > 0 || prepKit.systemDesignTopics.length > 0) && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4">
                {prepKit.dsaRecommendations.length > 0 && (
                  <div className="space-y-2">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-2 text-sm">
                      <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>DSA Practice Recommendations</span>
                    </span>
                    <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                      {prepKit.dsaRecommendations.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {prepKit.systemDesignTopics.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-2 text-sm">
                      <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <span>System Design Topics</span>
                    </span>
                    <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                      {prepKit.systemDesignTopics.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4">
              <div className="space-y-2">
                <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-2 text-sm">
                  <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Behavioral &amp; HR Questions (STAR Method)</span>
                </span>
                <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                  {prepKit.behavioralQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white block text-sm">
                  Suggested Preparation Checklist
                </span>
                <div className="space-y-1.5">
                  {prepKit.checklist.map((step, i) => {
                    const checked = Boolean(checkedSteps[`${selectedJob?.id || "default"}_${i}`]);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => toggleChecklist(i)}
                        className="w-full flex items-start space-x-2 text-left p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <span
                          className={`leading-relaxed ${
                            checked
                              ? "line-through text-slate-400"
                              : "text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
