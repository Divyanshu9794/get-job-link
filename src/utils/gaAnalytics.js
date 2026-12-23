import {
  logEvent,
  setAnalyticsCollectionEnabled,
  setDefaultEventParameters,
} from "firebase/analytics";
import { analytics } from "../firebase.js";
import { hasAnalyticsConsent } from "./consentMode.js";

const ATTRIBUTION_KEY = "gjl_utm_attribution";
const SENSITIVE_QUERY_KEYS = new Set([
  "email",
  "e",
  "phone",
  "mobile",
  "name",
  "user",
  "uid",
  "token",
  "auth",
  "code",
  "password",
  "secret",
  "resume",
  "key",
]);

let adminSessionActive = false;
let testDispatcher = null;
let lastConsentGrantedPageViewKey = "";
const recentEventTimestamps = new Map();

/**
 * Admin kill-switch helper — completely separated from user consent logic.
 * Returns true if the current session is an admin or the route is `/admin`.
 */
export function isAdminAnalyticsExcluded(pathnameOverride) {
  if (adminSessionActive) return true;
  const pathname =
    pathnameOverride !== undefined
      ? pathnameOverride
      : typeof window !== "undefined"
      ? window.location?.pathname || ""
      : "";
  return String(pathname).startsWith("/admin");
}

/**
 * Sets whether the current authenticated session belongs to an administrator.
 * Admin activity and `/admin` routes are excluded from GA4 tracking.
 */
export function setAnalyticsAdminMode(isAdmin, currentPathname) {
  adminSessionActive = Boolean(isAdmin);
  syncAnalyticsCollectionState(currentPathname);
}

/**
 * Returns true if analytics collection/events must be suppressed.
 * Basic Consent Mode: BOTH admin exclusion AND missing analytics consent suppress collection/events.
 */
export function isAnalyticsSuppressed(pathnameOverride) {
  if (isAdminAnalyticsExcluded(pathnameOverride)) return true;
  if (!hasAnalyticsConsent()) return true;
  return false;
}

/**
 * Synchronizes Firebase Analytics collection enabled state (Basic Consent Mode).
 * Collection stays disabled for admins AND for visitors who have not granted analytics consent.
 */
export function syncAnalyticsCollectionState(pathnameOverride) {
  if (typeof window === "undefined" || !analytics) return;
  try {
    const enabled = !isAdminAnalyticsExcluded(pathnameOverride) && hasAnalyticsConsent();
    setAnalyticsCollectionEnabled(analytics, enabled);
  } catch (err) {
    console.debug("GA4 collection sync skipped:", err?.message);
  }
}

/**
 * Allows unit tests to intercept emitted GA4 events without network calls.
 */
export function setAnalyticsDispatcherForTesting(fn) {
  testDispatcher = typeof fn === "function" ? fn : null;
}

/**
 * Clears in-memory deduplication state (for unit tests).
 */
export function resetAnalyticsDedupeForTesting() {
  recentEventTimestamps.clear();
  lastConsentGrantedPageViewKey = "";
}

/**
 * Records exactly ONE `page_view` for the current SPA route when a visitor grants
 * analytics consent mid-visit (since Basic Consent Mode dropped the initial page_view).
 * Deduplicated against rapid consent update events and React lifecycle re-renders.
 */
export function trackConsentGrantedPageView(pathname = "/", { search = "" } = {}) {
  if (isAnalyticsSuppressed(pathname)) return false;

  const cleanPath = String(pathname || "/").split("?")[0] || "/";
  const fullPath = `${cleanPath}${search || ""}`.slice(0, 200);
  if (lastConsentGrantedPageViewKey === fullPath) return false;
  if (shouldSkipEvent(`consent_page_view:${fullPath}`, 2000, pathname)) return false;

  lastConsentGrantedPageViewKey = fullPath;
  const pageType = getPageType(cleanPath);
  const pageTitle =
    (typeof document !== "undefined" && document.title) || getDefaultRouteTitle(cleanPath);
  const pageLocation =
    typeof window !== "undefined" && window.location?.href
      ? window.location.href.slice(0, 300)
      : `https://getjoblink.in${fullPath}`;

  return trackGaEvent(
    "page_view",
    {
      page_path: fullPath,
      page_location: pageLocation,
      page_title: pageTitle.slice(0, 150),
      page_type: pageType,
    },
    { pathname: cleanPath }
  );
}

function shouldDedupe(key, windowMs = 1500) {
  if (!key) return false;
  const now = Date.now();
  const prev = recentEventTimestamps.get(key);
  if (typeof prev === "number" && now - prev < windowMs) {
    return true;
  }
  recentEventTimestamps.set(key, now);
  if (recentEventTimestamps.size > 200) {
    const cutoff = now - 30000;
    for (const [k, ts] of recentEventTimestamps.entries()) {
      if (ts < cutoff) recentEventTimestamps.delete(k);
    }
  }
  return false;
}

function shouldSkipEvent(dedupeKey, windowMs = 1500, pathnameOverride) {
  if (isAnalyticsSuppressed(pathnameOverride)) return true;
  return shouldDedupe(dedupeKey, windowMs);
}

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
 * Captures UTM parameters on entry and persists them for UX nudges (without overriding GA4 session attribution).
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
 * Reads previously captured UTM attribution for UX nudges.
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
 * Resolves a consistent `page_type` slug from any app pathname.
 */
export function getPageType(pathname = "/") {
  const clean = String(pathname || "/").split("?")[0].replace(/\/+$/, "") || "/";
  if (clean === "/") return "home";
  if (clean === "/jobs/india" || clean === "/jobs/world" || clean === "/jobs/remote") {
    return "job_listing";
  }
  if (clean.startsWith("/jobs/")) return "seo_category";
  if (clean.startsWith("/job/")) return "job_detail";
  if (clean === "/for-you") return "for_you";
  if (clean === "/job-drops" || clean === "/daily-jobs") return "daily_jobs";
  if (clean.startsWith("/collections")) return "collections";
  if (clean.startsWith("/companies/") || clean.startsWith("/hiring-radar/company/")) {
    return "company_intelligence";
  }
  if (clean === "/companies") return "companies_directory";
  if (clean === "/hiring-radar") return "hiring_radar";
  if (clean === "/hiring-leaderboard") return "hiring_leaderboard";
  if (clean === "/opportunity-map") return "opportunity_map";
  if (clean === "/opportunity-forecast") return "opportunity_forecast";
  if (clean === "/alerts") return "job_alerts";
  if (clean === "/resume") return "resume_builder";
  if (clean === "/ats-checker") return "ats_checker";
  if (clean.startsWith("/profile")) return "profile";
  if (clean.startsWith("/career-guides")) return "career_guides";
  if (clean.startsWith("/community")) return "community";
  if (clean.startsWith("/passport")) return "passport";
  if (clean === "/project-proof") return "project_proof";
  if (clean === "/missions") return "missions";
  if (clean === "/skill-dna") return "skill_dna";
  if (clean === "/opportunity-unlocker") return "opportunity_unlocker";
  if (clean === "/salary-benchmark") return "salary_benchmark";
  if (clean === "/typing-speed-test" || clean === "/typing-test") return "typing_test";
  if (clean === "/career-companion") return "career_companion";
  if (clean.startsWith("/admin")) return "admin";
  if (clean === "/privacy" || clean === "/privacy-policy") return "privacy";
  if (clean === "/terms" || clean === "/terms-and-conditions") return "terms";
  if (clean === "/about") return "about";
  if (clean === "/contact") return "contact";
  return "other";
}

/**
 * Returns an immediate fallback document.title for a route prior to async SEO data loads,
 * ensuring GA4 History Change page_views never capture the previous route's title.
 */
export function getDefaultRouteTitle(pathname = "/") {
  const clean = String(pathname || "/").split("?")[0].replace(/\/+$/, "") || "/";
  if (clean === "/") return "Verified Daily Tech Jobs in India & Remote | GetJobLink";
  if (clean === "/jobs/india") return "Tech Jobs in India | GetJobLink";
  if (clean === "/jobs/world") return "Worldwide Tech Jobs | GetJobLink";
  if (clean === "/jobs/remote") return "Remote Tech Jobs | GetJobLink";
  if (clean.startsWith("/jobs/")) return "Category Tech Jobs | GetJobLink";
  if (clean.startsWith("/job/")) return "Job Details & Direct Apply | GetJobLink";
  if (clean === "/for-you") return "For You Personalized Jobs | GetJobLink";
  if (clean === "/job-drops" || clean === "/daily-jobs") return "Daily Job Drop — Verified Tech Jobs | GetJobLink";
  if (clean.startsWith("/collections")) return "Curated Tech Job Collections | GetJobLink";
  if (clean === "/companies") return "Top Hiring Companies | GetJobLink";
  if (clean.startsWith("/companies/") || clean.startsWith("/hiring-radar/company/")) {
    return "Company Hiring Intelligence | GetJobLink";
  }
  if (clean === "/hiring-radar") return "Hiring Signal Radar | GetJobLink";
  if (clean === "/hiring-leaderboard") return "Hiring Leaderboard | GetJobLink";
  if (clean === "/opportunity-map") return "Opportunity Map | GetJobLink";
  if (clean === "/opportunity-forecast") return "Opportunity Forecast | GetJobLink";
  if (clean === "/alerts") return "Smart Job Alerts | GetJobLink";
  if (clean === "/resume") return "ATS Resume Builder | GetJobLink";
  if (clean === "/ats-checker") return "Free ATS Resume Score Checker | GetJobLink";
  if (clean === "/profile/saved-jobs") return "Saved Jobs | GetJobLink";
  if (clean === "/profile") return "Candidate Profile & Resume | GetJobLink";
  if (clean.startsWith("/career-guides")) return "Engineering Career Guides | GetJobLink";
  if (clean.startsWith("/community")) return "Job Seekers Lounge | GetJobLink";
  if (clean.startsWith("/passport")) return "Job Seeker Passport | GetJobLink";
  if (clean === "/salary-benchmark") return "Tech Salary Benchmarks | GetJobLink";
  if (clean === "/typing-speed-test" || clean === "/typing-test") return "Developer Typing Test | GetJobLink";
  if (clean === "/career-companion") return "GetJobLink Career Companion — Find Your Fit & Track Applications";
  if (clean.startsWith("/admin")) return "Admin Portal | GetJobLink";
  if (clean === "/privacy" || clean === "/privacy-policy") return "Privacy Policy | GetJobLink";
  if (clean === "/terms" || clean === "/terms-and-conditions") return "Terms of Service | GetJobLink";
  if (clean === "/about") return "About GetJobLink | GetJobLink";
  if (clean === "/contact") return "Contact Support | GetJobLink";
  return "GetJobLink";
}

/**
 * Updates default GA4 event context (`page_type`) and route title immediately on navigation.
 */
export function syncRouteAnalyticsContext(pathname = "/") {
  const pageType = getPageType(pathname);
  const defaultTitle = getDefaultRouteTitle(pathname);

  if (typeof document !== "undefined" && !String(pathname).startsWith("/admin")) {
    document.title = defaultTitle;
  }

  syncAnalyticsCollectionState(pathname);

  if (typeof window !== "undefined" && analytics && !isAnalyticsSuppressed(pathname)) {
    try {
      setDefaultEventParameters({ page_type: pageType });
    } catch {
      // Ignore if default params fail
    }
  }

  return { pageType, defaultTitle };
}

/**
 * Strips potentially sensitive query tokens from an external ATS URL while preserving destination context.
 */
export function sanitizeApplicationUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  try {
    const parsed = new URL(rawUrl.trim());
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    for (const key of [...parsed.searchParams.keys()]) {
      const lower = key.toLowerCase();
      if (SENSITIVE_QUERY_KEYS.has(lower) || lower.includes("email") || lower.includes("token")) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString().slice(0, 250);
  } catch {
    return "";
  }
}

/**
 * Builds consistent, PII-free GA4 parameters for job-related events.
 */
export function buildJobEventParams(job = {}, extra = {}) {
  const currentPath =
    typeof window !== "undefined" ? window.location?.pathname || "/" : "/";
  const pageType = extra.pageType || extra.page_type || getPageType(currentPath);

  const rawCategory = job.category || job.domain || "india";
  const rawExp = job.experience || job.experienceLevel || "";
  const rawType = job.employmentType || job.jobType || "";
  const rawLoc = job.location || (job.isRemote ? "Remote" : "India");
  const rawCompany = job.company || job.companyName || "";

  const base = {
    job_id: String(job.id || job.jobId || "").slice(0, 100),
    job_title: String(job.title || "").slice(0, 100),
    company_name: String(rawCompany).slice(0, 80),
    job_location: String(rawLoc).slice(0, 80),
    job_category: String(rawCategory).slice(0, 60),
    experience_level: String(rawExp).slice(0, 60),
    employment_type: String(rawType).slice(0, 50),
    page_type: pageType,
  };

  if (typeof window !== "undefined" && window.location?.href) {
    base.page_location = window.location.href.slice(0, 300);
  }

  return base;
}

/**
 * Sends a structured event to Google Analytics 4 via Firebase Analytics.
 * Enforces Consent Mode v2 and Admin Exclusion before sending.
 * Preserves native GA4 session attribution (does not overwrite UTM parameters).
 */
export function trackGaEvent(eventName, params = {}, options = {}) {
  if (!eventName || isAnalyticsSuppressed(options.pathname)) return false;

  const payload = Object.fromEntries(
    Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );

  if (testDispatcher) {
    testDispatcher(eventName, payload);
    return true;
  }

  if (typeof window === "undefined" || !analytics) return false;
  try {
    logEvent(analytics, eventName, payload);
    return true;
  } catch (err) {
    console.debug("GA4 trackGaEvent skipped:", err?.message);
    return false;
  }
}

/**
 * Tracks a Homepage view (`view_homepage`).
 */
export function trackHomepageView(category = "india", resultCount) {
  if (shouldSkipEvent(`view_homepage:${category}`, 1500)) return false;
  return trackGaEvent("view_homepage", {
    default_tab: category || "india",
    page_type: "home",
    ...(typeof resultCount === "number" ? { result_count: resultCount } : {}),
  });
}

/**
 * Tracks a Job List / Category / Curated Drop view (`view_job_list`).
 */
export function trackJobListView({
  listName = "/jobs/india",
  category = "india",
  resultCount = 0,
  pageType,
} = {}) {
  const dedupeKey = `view_job_list:${listName}:${category}`;
  if (shouldSkipEvent(dedupeKey, 1500)) return false;
  return trackGaEvent("view_job_list", {
    list_name: String(listName || "").slice(0, 80),
    category: String(category || "india").slice(0, 40),
    job_category: String(category || "india").slice(0, 40),
    result_count: typeof resultCount === "number" ? resultCount : 0,
    page_type: pageType || getPageType(listName),
  });
}

/**
 * Tracks keyword searches (`search_jobs`) and search result impressions (`view_search_results`).
 */
export function trackSearchJobs(searchTerm, resultCount = 0, source = "job_listing") {
  const q = String(searchTerm || "").trim();
  if (!q) return false;
  const normalizedKey = `${q.toLowerCase()}:${source}`;
  if (shouldSkipEvent(`search_jobs:${normalizedKey}`, 1500)) return false;

  const pageType = getPageType(
    typeof window !== "undefined" ? window.location?.pathname || "/" : "/"
  );
  const count = typeof resultCount === "number" ? resultCount : 0;

  const sent = trackGaEvent("search_jobs", {
    search_term: q.slice(0, 60),
    result_count: count,
    source: String(source || "job_listing").slice(0, 40),
    page_type: pageType,
  });

  trackGaEvent("view_search_results", {
    search_term: q.slice(0, 60),
    result_count: count,
    source: String(source || "job_listing").slice(0, 40),
    page_type: pageType,
  });

  return sent;
}

/**
 * Tracks structured filter usage (`filter_jobs`).
 */
export function trackFilterJobs(filters = {}, resultCount = 0, category = "india") {
  const active = Object.entries(filters)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}:${v}`);
  if (active.length === 0) return false;
  const activeStr = active.join("|").slice(0, 100);
  if (shouldSkipEvent(`filter_jobs:${category}:${activeStr}`, 1000)) return false;

  return trackGaEvent("filter_jobs", {
    active_filters: activeStr,
    filter_count: active.length,
    result_count: typeof resultCount === "number" ? resultCount : 0,
    category: String(category || "india").slice(0, 40),
    job_category: String(category || "india").slice(0, 40),
  });
}

/**
 * Tracks a Job Detail Page view (`view_job_detail`).
 * Deduplicated per job ID so fallback hydration never double-fires.
 */
export function trackJobDetailView(job) {
  const jobId = job?.id || job?.jobId;
  if (!jobId) return false;
  if (shouldSkipEvent(`view_job_detail:${jobId}`, 2000)) return false;

  const params = buildJobEventParams(job, { pageType: "job_detail" });
  return trackGaEvent("view_job_detail", params);
}

/**
 * Tracks an outbound employer Apply button click (`click_apply`) with full job/company context,
 * deduplicated per click burst, using beacon transport for external tab transitions.
 * Emits a local event so non-subscribed visitors can be shown a post-apply alert nudge.
 */
export function trackApplyClick(job, sourceOrOptions = "job_card") {
  if (!job) return false;
  const opts =
    typeof sourceOrOptions === "string"
      ? { source: sourceOrOptions }
      : sourceOrOptions || {};
  const source = String(opts.source || "job_card").slice(0, 40);
  const jobId = String(job.id || job.jobId || "");

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent("gjl_post_apply_nudge", {
          detail: {
            jobId,
            jobTitle: job.title || "tech roles",
            company: job.company || job.companyName || "",
            category: job.category || "india",
          },
        })
      );
    } catch {
      // Ignore event dispatch failure
    }
  }

  if (shouldSkipEvent(`click_apply:${jobId}:${source}`, 1500)) {
    return false;
  }

  const rawApplyUrl =
    opts.applicationUrl || job.applicationUrl || job.applyUrl || job.url || "";
  const sanitizedUrl = sanitizeApplicationUrl(rawApplyUrl);

  const params = {
    ...buildJobEventParams(job, { pageType: opts.pageType }),
    source,
    ...(sanitizedUrl ? { application_url: sanitizedUrl } : {}),
    transport_type: "beacon",
  };

  return trackGaEvent("click_apply", params);
}

/**
 * Tracks returning to the job detail tab after visiting the external employer link.
 */
export function trackReturnToJob(job, awaySeconds = 0) {
  const jobId = job?.id || job?.jobId;
  if (!jobId) return false;
  return trackGaEvent("return_to_job", {
    ...buildJobEventParams(job, { pageType: "job_detail" }),
    away_seconds: Math.max(0, Math.round(awaySeconds || 0)),
  });
}

/**
 * Tracks bookmarking/saving OR unsaving a job (`save_job` / `remove_saved_job`).
 */
export function trackSaveJob(job, isSaved, source = "job_card") {
  if (!job) return false;
  const eventName = isSaved ? "save_job" : "remove_saved_job";
  return trackGaEvent(eventName, {
    ...buildJobEventParams(job),
    source: String(source || "job_card").slice(0, 40),
  });
}

/**
 * Tracks sign-up / login completion (never transmits user PII).
 */
export function trackAuthEvent(mode = "login", method = "google") {
  return trackGaEvent(mode === "sign_up" ? "sign_up" : "login", {
    method: String(method || "google").slice(0, 30),
  });
}

/**
 * Tracks PDF/DOCX resume upload in ATS Checker, Job Detail, or Profile (no resume content or filename PII).
 */
export function trackResumeUpload(fileType = "pdf", source = "ats_checker") {
  return trackGaEvent("resume_upload", {
    file_type: String(fileType || "pdf").slice(0, 20),
    source: String(source || "ats_checker").slice(0, 40),
  });
}

/**
 * Tracks Resume Builder actions (`use_resume_builder`).
 */
export function trackResumeBuilderUsage(action = "download") {
  return trackGaEvent("use_resume_builder", { action });
}

/**
 * Tracks ATS Score Checker scans (`use_ats_checker`).
 */
export function trackAtsCheckerUsage(action = "scan", score = null) {
  return trackGaEvent("use_ats_checker", {
    action,
    ...(typeof score === "number" ? { ats_score: score } : {}),
  });
}

/**
 * Tracks custom job alert creation (`create_job_alert`).
 */
export function trackCreateJobAlert(role = "Tech", frequency = "Daily") {
  return trackGaEvent("create_job_alert", {
    role: String(role || "Tech").slice(0, 50),
    frequency: String(frequency || "Daily").slice(0, 20),
  });
}

/**
 * Tracks Job Alert / Digest subscriptions (`subscribe_job_alerts`).
 */
export function trackAlertSubscription(source = "modal", frequency = "daily") {
  return trackGaEvent("subscribe_job_alerts", {
    source: String(source || "modal").slice(0, 40),
    frequency: String(frequency || "daily").slice(0, 20),
  });
}

/**
 * Tracks social share and link-copy clicks on job cards/modals (`share`).
 */
export function trackShareClick(platform = "copy", job = null) {
  return trackGaEvent("share", {
    method: String(platform || "copy").slice(0, 30),
    content_type: "job",
    item_id: String(job?.id || job?.jobId || "").slice(0, 100),
    ...(job ? { company_name: String(job.company || job.companyName || "").slice(0, 80) } : {}),
  });
}

/**
 * Tracks email digest unsubscribes (`email_unsubscribe`).
 */
export function trackEmailUnsubscribe(mode = "all", method = "manual") {
  return trackGaEvent("email_unsubscribe", {
    mode: String(mode || "all").slice(0, 30),
    method: String(method || "manual").slice(0, 30),
  });
}

/**
 * Tracks job-link landings originating from email campaigns (`email_job_click`).
 */
export function trackEmailLandingIfPresent(search = "", pathname = "/") {
  const utm = parseUtmParams(search);
  if (!utm || String(utm.utm_source || "").toLowerCase() !== "email") return false;
  const cleanPath = String(pathname || "/").slice(0, 120);
  if (shouldSkipEvent(`email_job_click:${cleanPath}:${utm.utm_campaign || ""}`, 5000, pathname)) {
    return false;
  }
  return trackGaEvent("email_job_click", {
    campaign: String(utm.utm_campaign || "daily_job_digest").slice(0, 60),
    landing_path: cleanPath,
    page_type: getPageType(cleanPath),
  });
}

/**
 * Tracks Career Companion dashboard/landing views (`career_companion_view`).
 */
export function trackCareerCompanionView(section = "overview", isAuthenticated = false) {
  const cleanSection = String(section || "overview").slice(0, 40);
  if (shouldSkipEvent(`career_companion_view:${cleanSection}`, 2000)) return false;
  return trackGaEvent("career_companion_view", {
    section: cleanSection,
    auth_state: isAuthenticated ? "signed_in" : "guest",
    page_type: "career_companion",
  });
}

/**
 * Tracks initiating a JobFit Resume-vs-JD analysis (`job_fit_started`). Never sends resume contents.
 */
export function trackJobFitStarted(job = null, source = "job_detail") {
  const jobId = String(job?.id || job?.jobId || "custom").slice(0, 80);
  if (shouldSkipEvent(`job_fit_started:${jobId}:${source}`, 1500)) return false;
  return trackGaEvent("job_fit_started", {
    ...(job ? buildJobEventParams(job) : { page_type: "career_companion" }),
    source: String(source || "job_detail").slice(0, 40),
  });
}

/**
 * Tracks completing a JobFit evaluation (`job_fit_completed`). Never sends resume contents.
 */
export function trackJobFitCompleted(job = null, overallMatch = 0) {
  const jobId = String(job?.id || job?.jobId || "custom").slice(0, 80);
  if (shouldSkipEvent(`job_fit_completed:${jobId}:${overallMatch}`, 1500)) return false;
  return trackGaEvent("job_fit_completed", {
    ...(job ? buildJobEventParams(job) : { page_type: "career_companion" }),
    match_percentage: Math.max(0, Math.min(100, Math.round(Number(overallMatch) || 0))),
  });
}

/**
 * Tracks viewing the Skill Gap Roadmap (`roadmap_viewed`).
 */
export function trackRoadmapViewed(skillCount = 0) {
  if (shouldSkipEvent(`roadmap_viewed:${skillCount}`, 2000)) return false;
  return trackGaEvent("roadmap_viewed", {
    skill_count: Math.max(0, Math.round(Number(skillCount) || 0)),
    page_type: "career_companion",
  });
}

/**
 * Tracks updating a skill's learning status (`skill_progress_updated`).
 */
export function trackSkillProgressUpdated(skillName = "", status = "learning") {
  const cleanSkill = String(skillName || "skill").slice(0, 50);
  return trackGaEvent("skill_progress_updated", {
    skill_name: cleanSkill,
    progress_status: String(status || "learning").slice(0, 30),
    page_type: "career_companion",
  });
}

/**
 * Tracks opening the Interview Preparation Kit (`interview_prep_opened`).
 */
export function trackInterviewPrepOpened(job = null) {
  const jobId = String(job?.id || job?.jobId || "general").slice(0, 80);
  if (shouldSkipEvent(`interview_prep_opened:${jobId}`, 1500)) return false;
  return trackGaEvent("interview_prep_opened", {
    ...(job ? buildJobEventParams(job) : { page_type: "career_companion" }),
  });
}

/**
 * Tracks adding a job to the candidate Application Tracker (`job_added_to_tracker`).
 */
export function trackJobAddedToTracker(job = null, status = "Saved") {
  const jobId = String(job?.id || job?.jobId || "custom").slice(0, 80);
  if (shouldSkipEvent(`job_added_to_tracker:${jobId}`, 1500)) return false;
  return trackGaEvent("job_added_to_tracker", {
    ...(job ? buildJobEventParams(job) : { page_type: "career_companion" }),
    tracker_status: String(status || "Saved").slice(0, 30),
  });
}

/**
 * Tracks updating or deleting an entry inside Application Tracker (`application_tracker_updated`).
 */
export function trackApplicationTrackerUpdated(status = "Applied", action = "status_change") {
  return trackGaEvent("application_tracker_updated", {
    tracker_status: String(status || "Applied").slice(0, 30),
    action: String(action || "status_change").slice(0, 30),
    page_type: "career_companion",
  });
}

/**
 * Tracks Daily Job Drop page & segment views (`daily_job_drop_view`).
 */
export function trackDailyJobDropView(tab = "all", count = 0) {
  const cleanTab = String(tab || "all").slice(0, 30);
  if (shouldSkipEvent(`daily_job_drop_view:${cleanTab}`, 2000)) return false;
  return trackGaEvent("daily_job_drop_view", {
    drop_tab: cleanTab,
    result_count: Math.max(0, Math.round(Number(count) || 0)),
    page_type: "daily_jobs",
  });
}

/**
 * Tracks adding or removing a company from the candidate's watchlist
 * (`company_watchlist_added` / `company_watchlist_removed`).
 */
export function trackCompanyWatchlistToggle(companyName = "", added = true, source = "companies_directory") {
  const cleanCompany = String(companyName || "").trim().slice(0, 80);
  if (!cleanCompany) return false;
  const eventName = added ? "company_watchlist_added" : "company_watchlist_removed";
  return trackGaEvent(eventName, {
    company_name: cleanCompany,
    source: String(source || "companies_directory").slice(0, 40),
  });
}

/**
 * Tracks enabling or disabling a job alert (`job_alert_enabled` / `job_alert_disabled`).
 */
export function trackJobAlertStatusChange(enabled = true, frequency = "Daily", role = "Tech") {
  const eventName = enabled ? "job_alert_enabled" : "job_alert_disabled";
  return trackGaEvent(eventName, {
    frequency: String(frequency || "Daily").slice(0, 20),
    role: String(role || "Tech").slice(0, 50),
  });
}

/**
 * Tracks creating/opening a shareable job card or link (`job_share_created`).
 */
export function trackJobShareCreated(method = "copy_link", job = null) {
  const jobId = String(job?.id || job?.jobId || "drop").slice(0, 80);
  if (shouldSkipEvent(`job_share_created:${jobId}:${method}`, 1000)) return false;
  return trackGaEvent("job_share_created", {
    method: String(method || "copy_link").slice(0, 30),
    ...(job ? buildJobEventParams(job) : { page_type: "daily_jobs" }),
  });
}

/**
 * Tracks visits arriving via shared GetJobLink opportunity links (`share_link_visit`).
 */
export function trackShareLinkVisitIfPresent(search = "", pathname = "/") {
  const utm = parseUtmParams(search);
  const campaign = String(utm?.utm_campaign || "").toLowerCase();
  if (!utm || !["job_share", "user_share", "daily_drop_share"].includes(campaign)) {
    return false;
  }
  const cleanPath = String(pathname || "/").slice(0, 120);
  if (shouldSkipEvent(`share_link_visit:${cleanPath}:${campaign}`, 5000, pathname)) {
    return false;
  }
  return trackGaEvent("share_link_visit", {
    utm_source: String(utm.utm_source || "social").slice(0, 40),
    utm_medium: String(utm.utm_medium || "social").slice(0, 40),
    utm_campaign: campaign.slice(0, 60),
    landing_path: cleanPath,
    page_type: getPageType(cleanPath),
  });
}
