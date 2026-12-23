import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  MapPin,
  Clock,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Bookmark,
  Link2,
  Check,
  Share2,
} from "lucide-react";
import {
  isRemoteJob,
  timeAgo,
  getCompanyInitials,
  getCompanyColor,
  getApplyUrl,
  formatDisplaySalary,
} from "../utils/jobClassification";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import ShareJobModal from "./ShareJobModal";
import FloatingJobCard3D from "./three/FloatingJobCard3D";
import { trackApplyClick, trackSaveJob, trackShareClick } from "../utils/gaAnalytics";

export default function JobCard({
  job,
  isAdmin = false,
  isSelected = false,
  onToggleSelect = null,
}) {
  const navigate = useNavigate();
  const { isJobSaved, toggleSaveJob } = useAuth();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  if (!job) return null;

  const isRemote = isRemoteJob(job);
  const colorScheme = getCompanyColor(job.company);
  const initials = getCompanyInitials(job.company);
  const applyUrl = getApplyUrl(job);
  const saved = isJobSaved(job.id);

  const handleDirectApply = (e) => {
    e.stopPropagation();
    trackApplyClick(job, { source: "job_card", applicationUrl: applyUrl });
    window.open(applyUrl, "_blank", "noopener,noreferrer");
  };

  const handleToggleBookmark = async (e) => {
    e.stopPropagation();
    try {
      const isNowSaved = await toggleSaveJob(job);
      trackSaveJob(job, isNowSaved, "job_card");
      showToast(isNowSaved ? "Job saved to your bookmarks!" : "Job removed from bookmarks.");
    } catch (err) {
      showToast(err.message || "Please log in to save jobs.", "info");
    }
  };

  const handleCopyLink = async (e) => {
    e.stopPropagation();
    const url = `${window.location.origin}/job/${job.id}`;
    const textToCopy = e.shiftKey
      ? `🔥 Hiring: ${job.title} at ${job.company}\n📍 Location: ${job.location || "India"}\n💼 Experience: ${displayExperience()}\n🔗 Apply & View Details: ${url}`
      : url;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = textToCopy;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        textArea.remove();
      }
      setCopied(true);
      trackShareClick("copy_card_link", job);
      showToast(e.shiftKey ? "Full job details copied for sharing!" : "Job link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link:", err);
      showToast("Failed to copy link", "error");
    }
  };

  const isValidBadge = (val) => {
    if (!val || typeof val === "object") return false;
    const str = String(val).trim().toLowerCase();
    if (str.startsWith("{") || str.startsWith("[") || str.includes("@type")) return false;
    return str !== "" && str !== "null" && str !== "undefined" && str !== "not disclosed" && str !== "competitive" && str !== "n/a";
  };

  // Format experience string for compact display
  const displayExperience = () => {
    const rawExp = job.experience;
    if (!rawExp || String(rawExp).trim().toLowerCase() === "null" || String(rawExp).trim().toLowerCase() === "undefined") {
      return "0+ yrs";
    }
    const exp = String(rawExp).trim();
    if (exp.toLowerCase().includes("fresher")) return "Fresher";
    if (exp.toLowerCase().includes("more than 0")) return "0-1 yr";
    if (exp.toLowerCase().includes("more than 1")) return "1+ yrs";
    if (exp.toLowerCase().includes("more than 2")) return "2+ yrs";
    if (exp.toLowerCase().includes("more than 3")) return "3+ yrs";
    if (exp.toLowerCase().includes("more than 4")) return "4+ yrs";
    return exp.length > 14 ? exp.slice(0, 12) + "…" : exp;
  };

  return (
    <FloatingJobCard3D>
    <article
      className={`group relative bg-white/95 dark:bg-slate-900/80 backdrop-blur-md border ${
        isSelected
          ? "border-blue-500 ring-2 ring-blue-500/30 bg-blue-50/10 dark:bg-blue-950/20 shadow-xs"
          : "border-slate-200/90 dark:border-slate-800/90 hover:border-blue-400 dark:hover:border-blue-500/80 hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-950/50"
      } rounded-xl p-3 sm:p-4 transition-all duration-150 flex items-center justify-between gap-2 w-full min-h-[86px]`}
    >
      {/* Left: Checkbox (Admin Only) + Company Avatar & Job Info */}
      <div className="flex items-start space-x-3 min-w-0 flex-1 pr-2">
        {isAdmin && onToggleSelect && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(job.id);
            }}
            className="relative z-10 p-1.5 -ml-1 text-slate-500 hover:text-blue-600 transition-colors cursor-pointer shrink-0"
            title={isSelected ? "Deselect job" : "Select job for LinkedIn share"}
          >
            <input
              type="checkbox"
              checked={isSelected}
              aria-label={`Select ${job.title || "job"} for LinkedIn share`}
              onChange={() => {}}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer pointer-events-none"
            />
          </div>
        )}

        {/* Company Avatar / Logo */}
        <div
          aria-hidden="true"
          className={`w-11 h-11 rounded-xl ${colorScheme.bg} ${colorScheme.text} ${colorScheme.border} border flex items-center justify-center font-black text-xs shrink-0 shadow-xs tracking-tight mt-0.5`}
        >
          {initials}
        </div>

        {/* Text Details */}
        <div className="min-w-0 flex-1">
          {/* Row 1: Title + Remote Tag */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              to={`/job/${job.id}`}
              className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 break-words transition-colors leading-snug tracking-tight hover:underline inline-flex items-center min-h-[24px] py-0.5 after:absolute after:inset-0 after:z-0"
            >
              {job.title}
            </Link>

            {isRemote && (
              <span className="relative z-10 shrink-0 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80 text-xs font-bold px-2 py-0.5 rounded-md">
                Remote
              </span>
            )}
          </div>

          {/* Row 2: Company • Location */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300 mt-1">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {job.company || "Company"}
            </span>
            <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">•</span>
            <span className="inline-flex items-start space-x-1 text-slate-600 dark:text-slate-300 text-xs leading-snug">
              <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="break-words">{job.location || "India"}</span>
            </span>
          </div>

          {/* Row 3: Metadata Badges (Type, Experience, Salary, ATS) */}
          <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
            {isValidBadge(job.jobType) && (
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium px-2 py-0.5 rounded">
                {String(job.jobType).trim()}
              </span>
            )}
            <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium px-2 py-0.5 rounded">
              {displayExperience()}
            </span>
            {formatDisplaySalary(job.salary) && (
              <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold px-2 py-0.5 rounded hidden sm:inline-block">
                {formatDisplaySalary(job.salary)}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/job/${job.id}#ats-section`);
              }}
              title="View role-specific ATS keywords & resume screening tips"
              className="relative z-10 inline-flex items-center space-x-1 min-h-[24px] px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold rounded-md transition-colors"
            >
              <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>ATS Tips</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right: Posted Date & Direct Apply Action */}
      <div className="relative z-10 flex flex-col items-end justify-between self-stretch shrink-0 pl-1">
        <span className="text-xs text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap flex items-center space-x-1">
          <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 hidden sm:inline" aria-hidden="true" />
          <span>{timeAgo(job.createdAt || job.date)}</span>
        </span>

        <div className="flex items-center space-x-1 mt-auto pt-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShareOpen(true);
            }}
            title="Share opportunity"
            className="min-w-[28px] min-h-[28px] p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors inline-flex items-center justify-center"
            aria-label="Share Job"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            title={copied ? "Copied!" : "Copy link (Shift+Click to copy full post text)"}
            className={`min-w-[28px] min-h-[28px] p-1.5 rounded-lg transition-colors inline-flex items-center justify-center ${
              copied
                ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
                : "text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
            }`}
            aria-label="Copy link to job details"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleBookmark}
            title={saved ? "Remove from saved jobs" : "Save job"}
            className={`min-w-[28px] min-h-[28px] p-1.5 rounded-lg transition-colors inline-flex items-center justify-center ${
              saved
                ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50"
                : "text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
            }`}
            aria-label={saved ? "Unsave Job" : "Save Job"}
          >
            <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-blue-600 dark:fill-blue-400 text-blue-600 dark:text-blue-400" : ""}`} />
          </button>
          <button
            type="button"
            onClick={handleDirectApply}
            title="Apply directly on employer site"
            className="min-w-[28px] min-h-[28px] p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors inline-flex items-center justify-center"
            aria-label="Direct Apply"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-blue-500 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all pointer-events-none" aria-hidden="true" />
        </div>
      </div>

      {/* Share Job Modal */}
      <ShareJobModal
        job={job}
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
      />
    </article>
    </FloatingJobCard3D>
  );
}
