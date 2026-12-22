import { useState } from "react";
import { createPortal } from "react-dom";
import {
  Share2,
  Copy,
  Check,
  X,
  MessageCircle,
  Send,
  Sparkles,
  MapPin,
  Briefcase,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { useToast } from "../context/ToastContext";
import { getCompanyColor, getCompanyInitials, isRemoteJob } from "../utils/jobClassification";
import {
  appendUtmParams,
  trackJobShareCreated,
  trackShareClick,
} from "../utils/gaAnalytics";

export default function ShareJobModal({ job, isOpen, onClose }) {
  const { showToast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  if (!isOpen || !job) return null;

  const canonicalJobUrl = `${window.location.origin}/job/${job.id}`;
  const buildTrackedUrl = (source) =>
    appendUtmParams(canonicalJobUrl, {
      source,
      medium: "social",
      campaign: "job_share",
    });

  const jobTitle = job.title || "Software Engineering Role";
  const company = job.company || "Leading Tech Company";
  const location = job.location || (isRemoteJob(job) ? "Remote" : "India");
  const exp = job.experience || "Fresher / Experienced";
  const colorScheme = getCompanyColor(company);
  const initials = getCompanyInitials(company);

  const buildShareMessage = (source) =>
    `${jobTitle} at ${company}\nLocation: ${location} | Experience: ${exp}\nApply directly (Zero spam): ${buildTrackedUrl(
      source
    )}\nShared via GetJobLink`;

  const recordShare = (method) => {
    trackShareClick(method, job);
    trackJobShareCreated(method, job);
  };

  const handleCopyLink = async () => {
    const tracked = buildTrackedUrl("copy_link");
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(tracked);
      } else {
        const ta = document.createElement("textarea");
        ta.value = tracked;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedLink(true);
      recordShare("copy_link");
      showToast("Shareable job link copied!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast("Could not copy link", "error");
    }
  };

  const handleCopySummary = async () => {
    const postText = buildShareMessage("copy_post");
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(postText);
      } else {
        const ta = document.createElement("textarea");
        ta.value = postText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedSummary(true);
      recordShare("copy_post");
      showToast("Formatted share card text copied!");
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      showToast("Could not copy summary", "error");
    }
  };

  const handleNativeShare = async () => {
    const trackedUrl = buildTrackedUrl("native_share");
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${jobTitle} at ${company} | GetJobLink`,
          text: buildShareMessage("native_share"),
          url: trackedUrl,
        });
        recordShare("native_share");
        showToast("Shared successfully!");
        onClose();
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Native share error:", err);
        }
      }
    } else {
      handleCopySummary();
    }
  };

  const handleWhatsApp = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
      buildShareMessage("whatsapp")
    )}`;
    recordShare("whatsapp");
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleLinkedIn = () => {
    const trackedUrl = buildTrackedUrl("linkedin");
    const liUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
      trackedUrl
    )}`;
    recordShare("linkedin");
    window.open(liUrl, "_blank", "noopener,noreferrer");
  };

  const handleTelegram = () => {
    const trackedUrl = buildTrackedUrl("telegram");
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(
      trackedUrl
    )}&text=${encodeURIComponent(`${jobTitle} at ${company} (${location})`)}`;
    recordShare("telegram");
    window.open(tgUrl, "_blank", "noopener,noreferrer");
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 my-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Shareable Job Card
              </h3>
              <p className="text-[11px] text-slate-400">
                Public verified job summary — zero private data included
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share Modal"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual Branded Shareable Card */}
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm bg-slate-50 dark:bg-slate-800/70">
          <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between text-[11px] text-white">
            <span className="font-black tracking-tight">
              GetJob<span className="text-blue-400">Link</span>
            </span>
            <span className="inline-flex items-center space-x-1 text-emerald-300 font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Direct ATS</span>
            </span>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <div className="flex items-start space-x-3">
              <div
                className={`w-11 h-11 rounded-xl ${colorScheme.bg} ${colorScheme.text} ${colorScheme.border} border flex items-center justify-center font-black text-sm shrink-0`}
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-black text-sm text-slate-900 dark:text-white leading-snug">
                  {jobTitle}
                </h4>
                <p className="font-bold text-blue-600 dark:text-blue-400 mt-0.5 truncate">
                  {company}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <MapPin className="w-3 h-3 text-slate-400" />
                <span>{location}</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <Briefcase className="w-3 h-3 text-slate-400" />
                <span>{exp}</span>
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700">
              <span className="font-mono text-[10px] text-slate-400 truncate max-w-[210px]">
                {canonicalJobUrl}
              </span>
              <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 shrink-0">
                <span>Apply Direct</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>

        {/* Quick Social Share Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-bold">
          <button
            type="button"
            onClick={handleWhatsApp}
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
          >
            <MessageCircle className="w-5 h-5 mb-1 text-emerald-600" />
            <span className="text-[11px]">WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleLinkedIn}
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
          >
            <svg className="w-5 h-5 mb-1 fill-blue-600" viewBox="0 0 24 24">
              <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
            </svg>
            <span className="text-[11px]">LinkedIn</span>
          </button>

          <button
            type="button"
            onClick={handleTelegram}
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
          >
            <Send className="w-5 h-5 mb-1 text-sky-500" />
            <span className="text-[11px]">Telegram</span>
          </button>

          {typeof navigator !== "undefined" && navigator.share ? (
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex flex-col items-center justify-center p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors"
            >
              <Share2 className="w-5 h-5 mb-1 text-purple-600" />
              <span className="text-[11px]">More Apps</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {copiedLink ? (
                <Check className="w-5 h-5 mb-1 text-emerald-600" />
              ) : (
                <Copy className="w-5 h-5 mb-1 text-slate-500" />
              )}
              <span className="text-[11px]">{copiedLink ? "Copied!" : "Copy Link"}</span>
            </button>
          )}
        </div>

        {/* Action Copy Options */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleCopySummary}
            className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            {copiedSummary ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            <span>{copiedSummary ? "Share Card Text Copied!" : "Copy Formatted Share Text"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition-colors"
          >
            {copiedLink ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4 text-slate-400" />
            )}
            <span>{copiedLink ? "URL Copied to Clipboard" : "Copy Shareable Job URL (UTM)"}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
