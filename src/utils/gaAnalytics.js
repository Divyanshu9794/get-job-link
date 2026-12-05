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
 * Tracks a Homepage view (`view_homepage`).
 */
export function trackHomepageView(category = "india") {
  trackGaEvent("view_homepage", {
    default_tab: category || "india",
  });
}

/**
 * Tracks a Job List / Category view (`view_job_list`).
 */
export function trackJobListView({ listName = "/jobs/india", category = "india", resultCount = 0 } = {}) {
  trackGaEvent("view_job_list", {
    list_name: String(listName || "").slice(0, 80),
    category: String(category || "india").slice(0, 40),
    result_count: typeof resultCount === "number" ? resultCount : 0,
  });
}

/**
 * Tracks keyword searches (`search_jobs`).
 */
export function trackSearchJobs(searchTerm, resultCount = 0, source = "job_listing") {
  const q = String(searchTerm || "").trim();
  if (!q) return;
  trackGaEvent("search_jobs", {
    search_term: q.slice(0, 60),
    result_count: typeof resultCount === "number" ? resultCount : 0,
    source: String(source || "job_listing").slice(0, 40),
  });
}

/**
 * Tracks structured filter usage (`filter_jobs`).
 */
export function trackFilterJobs(filters = {}, resultCount = 0, category = "india") {
  const active = Object.entries(filters)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}:${v}`);
  if (active.length === 0) return;
  trackGaEvent("filter_jobs", {
    active_filters: active.join("|").slice(0, 100),
    filter_count: active.length,
    result_count: typeof resultCount === "number" ? resultCount : 0,
    category: String(category || "india").slice(0, 40),
  });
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
 * Tracks returning to the job detail tab after visiting the external employer link.
 */
export function trackReturnToJob(job, awaySeconds = 0) {
  if (!job?.id) return;
  trackGaEvent("return_to_job", {
    job_id: job.id,
    company: (job.company || "").slice(0, 60),
    away_seconds: Math.max(0, Math.round(awaySeconds || 0)),
  });
}

/**
 * Tracks bookmarking/saving OR unsaving a job (`save_job` / `remove_saved_job`).
 */
export function trackSaveJob(job, isSaved) {
  if (!job) return;
  const eventName = isSaved ? "save_job" : "remove_saved_job";
  trackGaEvent(eventName, {
    job_id: job.id || "",
    job_title: (job.title || "").slice(0, 80),
    company: (job.company || "").slice(0, 60),
  });
}

/**
 * Tracks sign-up / login completion (never transmits user PII).
 */
export function trackAuthEvent(mode = "login", method = "google") {
  trackGaEvent(mode === "sign_up" ? "sign_up" : "login", {
    method: String(method || "google").slice(0, 30),
  });
}

/**
 * Tracks PDF/file resume upload in ATS Checker or Job Detail (no resume content or filename PII).
 */
export function trackResumeUpload(fileType = "pdf", source = "ats_checker") {
  trackGaEvent("resume_upload", {
    file_type: String(fileType || "pdf").slice(0, 20),
    source: String(source || "ats_checker").slice(0, 40),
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
 * Tracks custom job alert creation (`create_job_alert`).
 */
export function trackCreateJobAlert(role = "Tech", frequency = "Daily") {
  trackGaEvent("create_job_alert", {
    role: String(role || "Tech").slice(0, 50),
    frequency: String(frequency || "Daily").slice(0, 20),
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
