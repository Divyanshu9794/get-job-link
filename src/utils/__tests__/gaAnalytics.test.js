import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { fetchGa4AnalyticsReport } = require("../../../functions/ga4ReportService.js");

import {
  parseUtmParams,
  appendUtmParams,
  getPageType,
  getDefaultRouteTitle,
  sanitizeApplicationUrl,
  buildJobEventParams,
  trackGaEvent,
  trackApplyClick,
  trackJobDetailView,
  trackSearchJobs,
  trackFilterJobs,
  trackJobListView,
  setAnalyticsAdminMode,
  isAdminAnalyticsExcluded,
  isAnalyticsSuppressed,
  trackConsentGrantedPageView,
  setAnalyticsDispatcherForTesting,
  resetAnalyticsDedupeForTesting,
} from "../gaAnalytics.js";
import {
  CONSENT_STORAGE_KEY,
  toGtagConsentSettings,
  getStoredConsent,
  hasAnalyticsConsent,
  hasAdsConsent,
  updateConsentPreferences,
  resetConsentPreferences,
  applyInitialConsent,
} from "../consentMode.js";

function installMockBrowser(pathname = "/jobs/india") {
  const storage = new Map();
  const dispatchedEvents = [];
  const gtagCalls = [];
  const prevWindow = globalThis.window;

  globalThis.window = {
    location: {
      pathname,
      href: `https://getjoblink.in${pathname}`,
      search: "",
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    sessionStorage: {
      getItem: (k) => (storage.has(`ss:${k}`) ? storage.get(`ss:${k}`) : null),
      setItem: (k, v) => storage.set(`ss:${k}`, String(v)),
      removeItem: (k) => storage.delete(`ss:${k}`),
    },
    gtag: (...args) => gtagCalls.push(args),
    dispatchEvent: (ev) => dispatchedEvents.push(ev),
  };

  return {
    storage,
    dispatchedEvents,
    gtagCalls,
    restore: () => {
      globalThis.window = prevWindow;
    },
  };
}

describe("GA4 & UTM Attribution Utilities", () => {
  it("parses LinkedIn UTM parameters from URL search string", () => {
    const parsed = parseUtmParams("?utm_source=linkedin&utm_medium=social&utm_campaign=daily_jobs");
    assert.deepEqual(parsed, {
      utm_source: "linkedin",
      utm_medium: "social",
      utm_campaign: "daily_jobs",
    });
  });

  it("returns null when no UTM parameters are present", () => {
    assert.equal(parseUtmParams(""), null);
    assert.equal(parseUtmParams("?page=2&sort=newest"), null);
  });

  it("appends UTM params cleanly without clobbering existing query params", () => {
    const result = appendUtmParams("https://getjoblink.in/job/abc123?ref=card", {
      source: "linkedin",
      medium: "social",
      campaign: "batch_india",
    });
    const url = new URL(result);
    assert.equal(url.pathname, "/job/abc123");
    assert.equal(url.searchParams.get("ref"), "card");
    assert.equal(url.searchParams.get("utm_source"), "linkedin");
    assert.equal(url.searchParams.get("utm_medium"), "social");
    assert.equal(url.searchParams.get("utm_campaign"), "batch_india");
  });

  it("preserves pre-existing UTM source when already provided", () => {
    const result = appendUtmParams("https://getjoblink.in/?utm_source=newsletter", {
      source: "linkedin",
    });
    const url = new URL(result);
    assert.equal(url.searchParams.get("utm_source"), "newsletter");
  });
});

describe("Consent Mode v2 Behavior", () => {
  let env;

  beforeEach(() => {
    env = installMockBrowser("/jobs/india");
  });

  afterEach(() => {
    setAnalyticsAdminMode(false);
    setAnalyticsDispatcherForTesting(null);
    resetAnalyticsDedupeForTesting();
    env.restore();
  });

  it("denies analytics and ads storage by default when no user choice is stored", () => {
    assert.equal(getStoredConsent(), null);
    assert.equal(hasAnalyticsConsent(), false);
    assert.equal(hasAdsConsent(), false);

    let firebaseDefault = null;
    const settings = applyInitialConsent((s) => {
      firebaseDefault = s;
    });
    assert.equal(settings.analytics_storage, "denied");
    assert.equal(settings.ad_storage, "denied");
    assert.equal(settings.ad_user_data, "denied");
    assert.equal(settings.ad_personalization, "denied");
    assert.equal(settings.functionality_storage, "granted");
    assert.deepEqual(firebaseDefault, settings);
    // Single owner for `consent default`: when firebaseSetConsent is provided, gtag is NOT called redundantly
    assert.equal(env.gtagCalls.length, 0);
  });

  it("updates Consent Mode v2 and persists choices when user grants or revokes consent", () => {
    const consentCalls = [];
    updateConsentPreferences({ analytics: true, ads: false }, (s) => consentCalls.push(s));

    assert.equal(hasAnalyticsConsent(), true);
    assert.equal(hasAdsConsent(), false);
    assert.equal(consentCalls[0].analytics_storage, "granted");
    assert.equal(consentCalls[0].ad_storage, "denied");
    assert.ok(env.storage.get(CONSENT_STORAGE_KEY));

    resetConsentPreferences((s) => consentCalls.push(s));
    assert.equal(hasAnalyticsConsent(), false);
    assert.equal(consentCalls[1].analytics_storage, "denied");
    assert.deepEqual(toGtagConsentSettings({ analytics: true, ads: true }), {
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
      analytics_storage: "granted",
      functionality_storage: "granted",
      security_storage: "granted",
    });
  });
});

describe("Admin Exclusion, Parameter Standardization & Deduplication", () => {
  let env;
  let capturedEvents;

  beforeEach(() => {
    env = installMockBrowser("/job/job_123");
    capturedEvents = [];
    setAnalyticsDispatcherForTesting((name, params) => {
      capturedEvents.push({ name, params });
    });
    setAnalyticsAdminMode(false);
    resetAnalyticsDedupeForTesting();
  });

  afterEach(() => {
    setAnalyticsAdminMode(false);
    setAnalyticsDispatcherForTesting(null);
    resetAnalyticsDedupeForTesting();
    env.restore();
  });

  it("blocks custom events before consent is granted and enables them after consent", () => {
    const sampleJob = {
      id: "job_123",
      title: "Backend Engineer",
      company: "Acme Corp",
      location: "Bengaluru",
      category: "india",
      experience: "1 - 3 Years",
      employmentType: "Full Time",
      applicationUrl: "https://boards.greenhouse.io/acme/jobs/123?email=leak@test.com&source=getjoblink.in",
    };

    assert.equal(trackApplyClick(sampleJob, "job_detail_top"), false);
    assert.equal(capturedEvents.length, 0);

    updateConsentPreferences({ analytics: true, ads: false });
    assert.equal(trackApplyClick(sampleJob, "job_detail_top"), true);
    assert.equal(capturedEvents.length, 1);
    assert.equal(capturedEvents[0].name, "click_apply");
    assert.equal(capturedEvents[0].params.job_id, "job_123");
    assert.equal(capturedEvents[0].params.company_name, "Acme Corp");
    assert.equal(capturedEvents[0].params.job_location, "Bengaluru");
    assert.equal(capturedEvents[0].params.job_category, "india");
    assert.equal(capturedEvents[0].params.experience_level, "1 - 3 Years");
    assert.equal(capturedEvents[0].params.employment_type, "Full Time");
    assert.equal(capturedEvents[0].params.page_type, "job_detail");
    assert.equal(capturedEvents[0].params.transport_type, "beacon");
    assert.equal(
      capturedEvents[0].params.application_url,
      "https://boards.greenhouse.io/acme/jobs/123?source=getjoblink.in"
    );
  });

  it("excludes signed-in admin sessions and /admin routes even when consent is granted", () => {
    updateConsentPreferences({ analytics: true, ads: true });

    setAnalyticsAdminMode(true, "/jobs/india");
    assert.equal(isAnalyticsSuppressed("/jobs/india"), true);
    assert.equal(trackGaEvent("view_homepage", { default_tab: "india" }, { pathname: "/jobs/india" }), false);

    setAnalyticsAdminMode(false, "/admin");
    assert.equal(isAnalyticsSuppressed("/admin"), true);
    assert.equal(trackGaEvent("click_apply", { job_id: "x" }, { pathname: "/admin" }), false);

    assert.equal(capturedEvents.length, 0);
  });

  it("deduplicates burst click_apply, view_job_detail, search_jobs, filter_jobs, and view_job_list events", () => {
    updateConsentPreferences({ analytics: true, ads: false });
    const job = {
      id: "job_999",
      title: "SDE-1",
      company: "Razorpay",
      location: "Bengaluru",
      category: "india",
      experience: "Fresher",
      jobType: "Full Time",
      url: "https://razorpay.com/jobs/999",
    };

    assert.equal(trackApplyClick(job, "job_card"), true);
    assert.equal(trackApplyClick(job, "job_card"), false); // duplicate burst suppressed
    assert.equal(trackApplyClick(job, "job_detail_top"), true); // different placement fires

    assert.equal(trackJobDetailView(job), true);
    assert.equal(trackJobDetailView(job), false); // fallback duplicate suppressed

    assert.equal(trackSearchJobs("react", 12, "/jobs/india"), true);
    assert.equal(trackSearchJobs("React", 12, "/jobs/india"), false); // duplicate suppressed

    assert.equal(trackFilterJobs({ experience: "fresher" }, 10, "india"), true);
    assert.equal(trackFilterJobs({ experience: "fresher" }, 10, "india"), false);

    assert.equal(trackJobListView({ listName: "/jobs/india", category: "india", resultCount: 25 }), true);
    assert.equal(trackJobListView({ listName: "/jobs/india", category: "india", resultCount: 25 }), false);

    const names = capturedEvents.map((e) => e.name);
    assert.deepEqual(names, [
      "click_apply",
      "click_apply",
      "view_job_detail",
      "search_jobs",
      "view_search_results",
      "filter_jobs",
      "view_job_list",
    ]);
  });

  it("does not inject UTM parameters into GA4 event payloads", () => {
    updateConsentPreferences({ analytics: true, ads: false });
    env.storage.set(
      "ss:gjl_utm_attribution",
      JSON.stringify({ utm_source: "linkedin", utm_medium: "social" })
    );
    trackGaEvent("view_homepage", { default_tab: "india" });
    assert.equal(capturedEvents[0].params.utm_source, undefined);
    assert.equal(capturedEvents[0].params.utm_medium, undefined);
  });

  it("sanitizes sensitive query parameters from application URLs and resolves route metadata", () => {
    assert.equal(
      sanitizeApplicationUrl("https://jobs.lever.co/acme/123?token=secret&email=a@b.com&source=getjoblink.in"),
      "https://jobs.lever.co/acme/123?source=getjoblink.in"
    );
    assert.equal(sanitizeApplicationUrl("javascript:alert(1)"), "");

    assert.equal(getPageType("/"), "home");
    assert.equal(getPageType("/jobs/india"), "job_listing");
    assert.equal(getPageType("/job/abc"), "job_detail");
    assert.equal(getPageType("/admin"), "admin");
    assert.match(getDefaultRouteTitle("/for-you"), /For You/i);

    const built = buildJobEventParams({ id: "j1", title: "SWE", company: "Stripe", isRemote: true });
    assert.equal(built.company_name, "Stripe");
    assert.equal(built.job_location, "Remote");
    assert.equal(built.page_type, "job_detail");
  });
});

describe("GA4 Data API Report Service", () => {
  it("aggregates metrics, acquisition, retention, and degrades gracefully when custom dimensions are unregistered", async () => {
    const mockClient = {
      async runReport(req) {
        const dims = (req.dimensions || []).map((d) => d.name);
        if (dims.some((d) => d.startsWith("customEvent:"))) {
          throw new Error("Field customEvent:job_id is not a valid dimension");
        }
        if (dims.includes("eventName")) {
          return [
            {
              rows: [
                { dimensionValues: [{ value: "click_apply" }], metricValues: [{ value: "120" }, { value: "80" }] },
                { dimensionValues: [{ value: "view_job_detail" }], metricValues: [{ value: "600" }, { value: "450" }] },
                { dimensionValues: [{ value: "search_jobs" }], metricValues: [{ value: "90" }, { value: "40" }] },
                { dimensionValues: [{ value: "save_job" }], metricValues: [{ value: "15" }, { value: "10" }] },
              ],
            },
          ];
        }
        if (dims.includes("sessionDefaultChannelGroup") && req.dimensionFilter) {
          return [
            {
              rows: [
                { dimensionValues: [{ value: "Organic Social" }], metricValues: [{ value: "75" }] },
                { dimensionValues: [{ value: "Direct" }], metricValues: [{ value: "45" }] },
              ],
            },
          ];
        }
        if (dims.includes("sessionDefaultChannelGroup")) {
          return [
            {
              rows: [
                {
                  dimensionValues: [{ value: "Direct" }],
                  metricValues: [{ value: "500" }, { value: "450" }, { value: "250" }, { value: "0.5" }],
                },
                {
                  dimensionValues: [{ value: "Organic Social" }],
                  metricValues: [{ value: "300" }, { value: "280" }, { value: "180" }, { value: "0.6" }],
                },
              ],
            },
          ];
        }
        if (dims.includes("newVsReturning")) {
          return [
            {
              rows: [
                { dimensionValues: [{ value: "new" }], metricValues: [{ value: "400" }, { value: "420" }, { value: "200" }] },
                { dimensionValues: [{ value: "returning" }], metricValues: [{ value: "150" }, { value: "210" }, { value: "140" }] },
              ],
            },
          ];
        }
        if ((req.metrics || []).some((m) => m.name === "active1DayUsers")) {
          return [{ rows: [{ metricValues: [{ value: "120" }, { value: "540" }, { value: "1800" }] }] }];
        }
        if (dims.includes("date")) {
          return [
            {
              rows: [
                {
                  dimensionValues: [{ value: "20261220" }],
                  metricValues: [{ value: "100" }, { value: "80" }, { value: "120" }, { value: "60" }, { value: "220" }],
                },
              ],
            },
          ];
        }
        if (dims.includes("pagePath")) {
          return [
            {
              rows: [{ dimensionValues: [{ value: "/job/abc" }], metricValues: [{ value: "85" }, { value: "70" }] }],
            },
          ];
        }
        return [
          {
            rows: [
              {
                metricValues: [
                  { value: "550" },
                  { value: "400" },
                  { value: "520" },
                  { value: "800" },
                  { value: "430" },
                  { value: "0.5375" },
                  { value: "1400" },
                  { value: "42.5" },
                  { value: "3500" },
                ],
              },
            ],
          },
        ];
      },
    };

    const report = await fetchGa4AnalyticsReport({ client: mockClient, dateRangeParam: "7days" });
    assert.equal(report.configured, true);
    assert.equal(report.metrics.sessions, 800);
    assert.equal(report.metrics.engagedSessions, 430);
    assert.equal(report.metrics.applyButtonClicks, 120);
    assert.equal(report.acquisition.length, 2);
    assert.equal(report.acquisition[1].applyClicks, 75);
    assert.equal(report.retention.cohorts.dau, 120);
    assert.equal(report.jobPerformance.customDimensionsAvailable, false);
    assert.match(report.jobPerformance.customDimensionError, /customEvent:job_id/);
  });
});

describe("Basic Consent Mode v2 Regression Suite", () => {
  let restoreBrowser;
  let emitted;

  beforeEach(() => {
    restoreBrowser = installMockBrowser("/jobs/india");
    emitted = [];
    resetAnalyticsDedupeForTesting();
    setAnalyticsAdminMode(false, "/jobs/india");
    setAnalyticsDispatcherForTesting((name, payload) => {
      emitted.push({ name, payload });
    });
  });

  afterEach(() => {
    setAnalyticsDispatcherForTesting(null);
    setAnalyticsAdminMode(false, "/jobs/india");
    restoreBrowser.restore();
  });

  it("blocks page_view and custom events on first visit without interaction", () => {
    assert.equal(hasAnalyticsConsent(), false);
    assert.equal(isAnalyticsSuppressed("/jobs/india"), true);
    assert.equal(trackConsentGrantedPageView("/jobs/india"), false);
    assert.equal(trackGaEvent("view_homepage", { page_type: "home" }), false);
    assert.equal(emitted.length, 0);
  });

  it("uses a single owner for consent default when index.html already initialized dataLayer", () => {
    globalThis.window.dataLayer = [["consent", "default", { analytics_storage: "denied" }]];
    let fbCalls = 0;
    applyInitialConsent(() => {
      fbCalls++;
    });
    assert.equal(fbCalls, 0);
    assert.equal(restoreBrowser.gtagCalls.length, 0);
  });

  it("uses a single owner for consent update on Accept All and emits exactly one page_view", () => {
    let fbUpdateCalls = 0;
    const rec = updateConsentPreferences({ analytics: true, ads: true }, () => {
      fbUpdateCalls++;
    });
    assert.equal(rec.analytics, true);
    assert.equal(fbUpdateCalls, 1);
    assert.equal(restoreBrowser.gtagCalls.length, 0);

    // First call emits page_view
    assert.equal(trackConsentGrantedPageView("/jobs/india", { search: "?exp=fresher" }), true);
    // Duplicate calls (React StrictMode / repeated consent event) are suppressed
    assert.equal(trackConsentGrantedPageView("/jobs/india", { search: "?exp=fresher" }), false);
    assert.equal(emitted.filter((e) => e.name === "page_view").length, 1);
  });

  it("keeps collection suppressed on Essential Only and allows Analytics ON / Ads OFF", () => {
    updateConsentPreferences({ analytics: false, ads: false });
    assert.equal(hasAnalyticsConsent(), false);
    assert.equal(trackConsentGrantedPageView("/jobs/india"), false);
    assert.equal(emitted.length, 0);

    updateConsentPreferences({ analytics: true, ads: false });
    assert.equal(hasAnalyticsConsent(), true);
    assert.equal(hasAdsConsent(), false);
    assert.equal(trackConsentGrantedPageView("/jobs/remote"), true);
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].name, "page_view");
  });

  it("revokes consent cleanly and stops future events", () => {
    updateConsentPreferences({ analytics: true, ads: true });
    assert.equal(hasAnalyticsConsent(), true);

    const gtagBeforeRevoke = restoreBrowser.gtagCalls.length;
    let fbRevokeCalls = 0;
    resetConsentPreferences(() => {
      fbRevokeCalls++;
    });
    assert.equal(fbRevokeCalls, 1);
    assert.equal(restoreBrowser.gtagCalls.length, gtagBeforeRevoke);
    assert.equal(hasAnalyticsConsent(), false);
    assert.equal(trackConsentGrantedPageView("/jobs/world"), false);
    assert.equal(trackGaEvent("click_apply", { job_id: "1" }), false);
    assert.equal(emitted.length, 0);
  });

  it("separates admin kill switch from user consent and blocks /admin even when consented", () => {
    updateConsentPreferences({ analytics: true, ads: true });
    assert.equal(hasAnalyticsConsent(), true);
    assert.equal(isAdminAnalyticsExcluded("/jobs/india"), false);
    assert.equal(isAdminAnalyticsExcluded("/admin"), true);
    assert.equal(isAnalyticsSuppressed("/admin"), true);

    setAnalyticsAdminMode(true, "/jobs/india");
    assert.equal(isAdminAnalyticsExcluded("/jobs/india"), true);
    assert.equal(isAnalyticsSuppressed("/jobs/india"), true);
    assert.equal(trackConsentGrantedPageView("/jobs/india"), false);
    assert.equal(emitted.length, 0);
  });
});
