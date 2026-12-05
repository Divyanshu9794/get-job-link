import { logEvent } from "firebase/analytics";
import { analytics } from "../firebase.js";

const ATTRIBUTION_KEY = "gjl_utm_attribution";

/**
 * Parses UTM parameters from a search string (e.g. "?utm_source=linkedin").
 * @param {string} search
 * @returns {{ utm_source?: string, utm_medium?: string, utm_campaign?: string } | null}
 */
export function parseUtmParams(search) {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const utm_source = params.get("utm_source")?.trim() || "";
    const utm_medium = params.get("utm_medium")?.trim() || "";
    const utm_campaign = params.get("utm_campaign")?.trim() || "";
    if (!utm_source && !utm_medium && !utm_campaign) return null;
    const result = {};
    if (utm_source) result.utm_source = utm_source;
    if (utm_medium) result.utm_medium = utm_medium;
    if (utm_campaign) result.utm_campaign = utm_campaign;
    return result;
  } catch {
    return null;
  }
}

/**
 * Captures UTM parameters on entry and persists them for the current browser session.
 */
export function captureAttributionFromUrl(search) {
  if (typeof window === "undefined") return null;
  const searchStr = search !== undefined ? search : window.location.search;
  const parsed = parseUtmParams(searchStr);
  if (parsed) {
    try {
      sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore storage restrictions
    }
    return parsed;
  }
  return getStoredAttribution();
}

/**
 * Reads previously captured UTM attribution for the current session.
 */
export function getStoredAttribution() {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(ATTRIBUTION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Safely appends UTM attribution query parameters to any URL without clobbering existing params.
 */
export function appendUtmParams(
  rawUrl,
  { source = "linkedin", medium = "social", campaign = "job_share" } = {}
) {
  if (!rawUrl || typeof rawUrl !== "string") return rawUrl;
  try {
    const url = new URL(rawUrl, "https://getjoblink.in");
    if (!url.searchParams.has("utm_source") && source) {
      url.searchParams.set("utm_source", source);
    }
    if (!url.searchParams.has("utm_medium") && medium) {
      url.searchParams.set("utm_medium", medium);
    }
    if (!url.searchParams.has("utm_campaign") && campaign) {
      url.searchParams.set("utm_campaign", campaign);
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Sends a structured event to Google Analytics 4 via Firebase Analytics.
 * Automatically attaches session UTM attribution if available.
 */
export function trackGaEvent(eventName, params = {}) {
  if (typeof window === "undefined" || !analytics) return;
  try {
    const attribution = getStoredAttribution();
    const payload = {
      ...params,
      ...(attribution || {}),
    };
    logEvent(analytics, eventName, payload);
  } catch (err) {
    console.debug("GA4 trackGaEvent skipped:", err?.message);
  }
}

/**
 * Tracks a Job Detail Page view (`view_job_detail` in functions/index.js).
 */
export function trackJobDetailView(job) {
  if (!job?.id) return;
  trackGaEvent("view_job_detail", {
    job_id: job.id,
    job_title: (job.title || "").slice(0, 80),
    company: (job.company || "").slice(0, 60),
    category: job.category || "india",
    location: (job.location || "").slice(0, 60),
  });
}

/**
 * Tracks an outbound employer Apply button click (`click_apply` in functions/index.js)
 * and emits a local event so non-subscribed visitors can be shown a post-apply alert nudge.
 */
export function trackApplyClick(job, source = "job_card") {
  if (!job) return;
  trackGaEvent("click_apply", {
    job_id: job.id || "",
    job_title: (job.title || "").slice(0, 80),
    company: (job.company || "").slice(0, 60),
    source,
  });

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent("gjl_post_apply_nudge", {
          detail: {
            jobId: job.id || "",
            jobTitle: job.title || "tech roles",
            company: job.company || "",
            category: job.category || "india",
          },
        })
      );
    } catch {
      // Ignore event dispatch failure
    }
  }
}

/**
 * Tracks bookmarking/saving a job (`save_job` in functions/index.js).
 */
export function trackSaveJob(job, isSaved) {
  if (!isSaved || !job) return;
  trackGaEvent("save_job", {
    job_id: job.id || "",
    job_title: (job.title || "").slice(0, 80),
    company: (job.company || "").slice(0, 60),
  });
}

/**
 * Tracks Resume Builder actions (`use_resume_builder` in functions/index.js).
 */
export function trackResumeBuilderUsage(action = "download") {
  trackGaEvent("use_resume_builder", { action });
}

/**
 * Tracks ATS Score Checker scans (`use_ats_checker` in functions/index.js).
 */
export function trackAtsCheckerUsage(action = "scan", score = null) {
  trackGaEvent("use_ats_checker", {
    action,
    ...(typeof score === "number" ? { ats_score: score } : {}),
  });
}

/**
 * Tracks Job Alert / Digest subscriptions.
 */
export function trackAlertSubscription(source = "modal", frequency = "daily") {
  trackGaEvent("subscribe_job_alerts", { source, frequency });
}

/**
 * Tracks social share clicks on job cards/modals.
 */
export function trackShareClick(platform = "copy", job = null) {
  trackGaEvent("share", {
    method: platform,
    content_type: "job",
    item_id: job?.id || "",
  });
}
