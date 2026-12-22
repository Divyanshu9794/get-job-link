import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  Sparkles,
  Briefcase,
  GraduationCap,
  BookmarkCheck,
  ArrowRight,
  LogIn,
  ShieldCheck,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { extractPdfText } from "../../utils/pdfExtractor";
import { evaluateJobFit } from "../../utils/careerCompanionEngine";
import {
  trackJobFitStarted,
  trackJobFitCompleted,
  trackResumeUpload,
} from "../../utils/gaAnalytics";

/**
 * Interactive JobFit (Resume vs JD) Analyzer Panel.
 * Used both inline on JobDetailPage and inside CareerCompanionPage.
 */
export default function JobFitReportCard({
  job,
  currentUser,
  userProfile,
  onLogin,
  onSaveResume,
  onSaveAnalysis,
  onOpenRoadmap,
  onOpenInterviewPrep,
  onAddToTracker,
  initialAnalysis = null,
  source = "job_detail",
}) {
  const [resumeText, setResumeText] = useState(
    () => userProfile?.defaultResume?.extractedText || ""
  );
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [savingResume, setSavingResume] = useState(false);
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (userProfile?.defaultResume?.extractedText && !resumeText) {
      setResumeText(userProfile.defaultResume.extractedText);
    }
  }, [userProfile, resumeText]);

  useEffect(() => {
    if (initialAnalysis) {
      setAnalysis(initialAnalysis);
    }
  }, [initialAnalysis]);

  const runAnalysis = (textOverride) => {
    const targetText = typeof textOverride === "string" ? textOverride : resumeText;
    setErrorMsg("");
    if (!job) {
      setErrorMsg("Select an active job posting first to run JobFit.");
      return;
    }
    if (!targetText || targetText.trim().length < 40) {
      setErrorMsg("Please upload a resume PDF, save a resume in Resume Builder, or paste at least a short resume summary first.");
      return;
    }

    trackJobFitStarted(job, source);
    const result = evaluateJobFit({
      resumeText: targetText,
      profile: userProfile || {},
      job,
    });
    if (result) {
      setAnalysis(result);
      setSavedFlag(false);
      trackJobFitCompleted(job, result.overallMatch);
    }
  };

  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractingPdf(true);
    setErrorMsg("");
    try {
      const ext = file.name?.split(".").pop()?.toLowerCase() || "pdf";
      trackResumeUpload(ext, "job_fit");
      const text = await extractPdfText(file);
      if (!text || text.trim().length < 30) {
        setErrorMsg("Could not extract readable text from this PDF. You can paste your resume text below or build one in Resume Builder.");
        return;
      }
      setResumeText(text);
      if (currentUser && typeof onSaveResume === "function") {
        setSavingResume(true);
        try {
          await onSaveResume({
            fileName: file.name,
            extractedText: text.slice(0, 25000),
          });
        } finally {
          setSavingResume(false);
        }
      }
      if (job) {
        runAnalysis(text);
      }
    } catch (err) {
      setErrorMsg(err?.message || "Failed to parse resume PDF. Try pasting text manually.");
    } finally {
      setExtractingPdf(false);
    }
  };

  const handleSaveReport = async () => {
    if (!analysis || typeof onSaveAnalysis !== "function") return;
    setSavingAnalysis(true);
    try {
      await onSaveAnalysis(analysis);
      setSavedFlag(true);
    } catch (err) {
      setErrorMsg(err?.message || "Could not save analysis.");
    } finally {
      setSavingAnalysis(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3 shadow-xs">
        <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
          <LogIn className="w-5 h-5" />
        </div>
        <h3 className="text-base font-black text-slate-900 dark:text-white">
          Sign In to Run JobFit Analysis
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          Check how your saved resume matches{" "}
          <strong>{job?.title || "this role"}</strong>, discover missing skills, save past reports, and sync recommendations privately to your account.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={onLogin}
            className="inline-flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In with Google</span>
          </button>
          <Link
            to="/resume"
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>Build Resume First</span>
          </Link>
        </div>
      </div>
    );
  }

  const hasSavedResume = Boolean(userProfile?.defaultResume?.extractedText);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="inline-flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>JobFit — Resume vs Job Match</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5">
            {job ? `${job.title} at ${job.company}` : "Evaluate Resume Compatibility"}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors">
            {extractingPdf || savingResume ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            )}
            <span>{extractingPdf ? "Reading PDF..." : "Upload Resume PDF"}</span>
            <input type="file" accept=".pdf" onChange={handlePdfUpload} className="hidden" />
          </label>
          <Link
            to="/resume"
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Resume Builder</span>
          </Link>
        </div>
      </div>

      {/* Empty resume guidance */}
      {!hasSavedResume && !resumeText.trim() && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-bold">No saved resume found on your profile yet.</p>
            <p className="opacity-90 mt-0.5">
              Upload a PDF above, paste your resume text below, or create a clean single-column resume in Resume Builder.
            </p>
          </div>
          <Link
            to="/resume"
            className="shrink-0 inline-flex items-center space-x-1 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl"
          >
            <span>Create Resume</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Resume text input + Run CTA */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor={`jobfit-resume-${job?.id || "main"}`} className="font-bold text-slate-700 dark:text-slate-300">
            Resume Text {hasSavedResume && "(Auto-loaded from your saved profile resume)"}
          </label>
          <span className="text-[11px] text-slate-400">
            Evaluated locally in-browser — never shared publicly
          </span>
        </div>
        <textarea
          id={`jobfit-resume-${job?.id || "main"}`}
          rows={4}
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          placeholder="Paste your resume text or upload a PDF above..."
          className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
        />

        {errorMsg && (
          <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2 font-medium">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runAnalysis()}
            className="inline-flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>{analysis ? "Re-run JobFit Analysis" : "Analyze My Fit"}</span>
          </button>

          {analysis && typeof onSaveAnalysis === "function" && (
            <button
              type="button"
              disabled={savingAnalysis || savedFlag}
              onClick={handleSaveReport}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors"
            >
              <BookmarkCheck className="w-4 h-4" />
              <span>{savedFlag ? "Saved to Companion" : savingAnalysis ? "Saving..." : "Save Analysis"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Structured Match Report */}
      {analysis && (
        <div className="space-y-5 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Top Score Summary */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-4">
            <div className="flex items-center space-x-4">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl shrink-0 border ${
                  analysis.overallMatch >= 75
                    ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"
                    : analysis.overallMatch >= 55
                    ? "bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                    : "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700"
                }`}
              >
                {analysis.overallMatch}%
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-sm text-slate-900 dark:text-white">
                    Overall JobFit Score
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                    {analysis.roleName}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {analysis.methodology}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs shrink-0">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                <span className="block text-[10px] font-bold uppercase text-slate-400">Skills</span>
                <span className="font-black text-slate-900 dark:text-white">{analysis.skillCoverageScore}%</span>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                <span className="block text-[10px] font-bold uppercase text-slate-400">ATS</span>
                <span className="font-black text-slate-900 dark:text-white">{analysis.atsScore}%</span>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                <span className="block text-[10px] font-bold uppercase text-slate-400">Exp</span>
                <span className="font-black text-slate-900 dark:text-white">{analysis.experienceScore}%</span>
              </div>
            </div>
          </div>

          {/* Skills Matched vs Missing Skills */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 rounded-2xl p-4 space-y-2">
              <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Skills Matched ({analysis.skillsMatched?.length || 0})</span>
              </span>
              {analysis.skillsMatched?.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {analysis.skillsMatched.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-semibold"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">
                  No direct JD skill matches detected in the resume text provided.
                </p>
              )}
            </div>

            <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 rounded-2xl p-4 space-y-2">
              <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center space-x-1.5">
                <AlertCircle className="w-4 h-4" />
                <span>Missing Skills or Unmentioned Terms ({analysis.missingSkills?.length || 0})</span>
              </span>
              {analysis.missingSkills?.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {analysis.missingSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-semibold"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-emerald-700 dark:text-emerald-300 font-medium">
                  All primary JD skills detected in your resume.
                </p>
              )}
            </div>
          </div>

          {/* Experience & Education Comparisons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
              <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Experience Requirement Comparison</span>
              </span>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                <div>
                  Required by JD: <strong className="text-slate-800 dark:text-slate-200">{analysis.experienceComparison?.required}</strong>
                </div>
                <div>
                  Detected in Resume/Profile:{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {analysis.experienceComparison?.candidateEstimatedYears !== null
                      ? `~${analysis.experienceComparison.candidateEstimatedYears} years`
                      : "Not clearly specified in resume text"}
                  </strong>
                </div>
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {analysis.experienceComparison?.summary}
              </p>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
              <span className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Education Requirement Comparison</span>
              </span>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                <div>
                  JD mentions: <strong className="text-slate-800 dark:text-slate-200">{analysis.educationComparison?.jdRequirement}</strong>
                </div>
                <div>
                  Resume status: <strong className="text-slate-800 dark:text-slate-200">{analysis.educationComparison?.resumeEducation}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Relevant Experience Excerpts & Keywords */}
          {analysis.relevantExperience?.length > 0 && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
              <span className="font-bold text-slate-900 dark:text-white block">
                Relevant Experience Detected in Your Resume
              </span>
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                {analysis.relevantExperience.map((line, i) => (
                  <li key={i} className="leading-relaxed">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {analysis.relevantKeywords?.length > 0 && (
            <div className="text-xs space-y-1.5">
              <span className="font-bold text-slate-700 dark:text-slate-300 block">
                Relevant JD Keywords Present in Resume ({analysis.relevantKeywords.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {analysis.relevantKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[11px]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Improvement Suggestions & Next Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2">
              <span className="font-bold text-slate-900 dark:text-white block">
                Resume Improvement Suggestions
              </span>
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                {(analysis.resumeImprovementSuggestions || []).map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            <div className="bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/50 rounded-2xl p-4 space-y-2">
              <span className="font-bold text-blue-900 dark:text-blue-200 block">
                Recommended Next Steps
              </span>
              <ul className="space-y-1.5 text-blue-900/90 dark:text-blue-200/90 list-disc list-inside">
                {(analysis.recommendedNextSteps || []).map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Quick Companion Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="inline-flex items-center space-x-1 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Honest analysis — never fabricates skills or guarantees hiring outcomes.</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {typeof onOpenRoadmap === "function" && (
                <button
                  type="button"
                  onClick={() => onOpenRoadmap(analysis)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold"
                >
                  Open Skill Roadmap
                </button>
              )}
              {typeof onOpenInterviewPrep === "function" && (
                <button
                  type="button"
                  onClick={() => onOpenInterviewPrep(job)}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Interview Prep Kit</span>
                </button>
              )}
              {typeof onAddToTracker === "function" && (
                <button
                  type="button"
                  onClick={() => onAddToTracker(job)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Add to Tracker
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
