import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { computeDailyJobDrop } from "../careerIntelligence.js";
import {
  getDefaultRouteTitle,
  getPageType,
  resetAnalyticsDedupeForTesting,
  setAnalyticsAdminMode,
  setAnalyticsDispatcherForTesting,
  trackCompanyWatchlistToggle,
  trackDailyJobDropView,
  trackJobAlertStatusChange,
  trackJobShareCreated,
  trackShareLinkVisitIfPresent,
} from "../gaAnalytics.js";
import { resetConsentPreferences, updateConsentPreferences } from "../consentMode.js";

const require = createRequire(import.meta.url);
const { matchesSubscriberPreferences } = require("../../../functions/emailDigestEngine.js");

function installMockBrowser(pathname = "/daily-jobs") {
  const storage = new Map();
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
    gtag: () => {},
    dispatchEvent: () => {},
  };
  return () => {
    globalThis.window = prevWindow;
  };
}

describe("Phase 1: Daily Job Drop & Smart Alert Company Watchlist", () => {
  it("computes Daily Job Drop segments accurately without fabricating closing dates or including expired/duplicate jobs", () => {
    const now = Date.now();
    const jobs = [
      {
        id: "j_fresh",
        title: "Software Engineer Intern",
        company: "Acme Labs",
        location: "Bengaluru",
        experience: "Fresher (0 - 1 Years)",
        status: "active",
        url: "https://acme.example/1",
        createdAt: now - 2 * 3600_000,
      },
      {
        id: "j_exp",
        title: "Senior Backend Engineer",
        company: "Acme Labs",
        location: "Remote",
        isRemote: true,
        experience: "3 - 5 Years",
        expiresAt: new Date(now + 3 * 24 * 3600_000).toISOString(),
        status: "active",
        url: "https://acme.example/2",
        createdAt: now - 4 * 3600_000,
      },
      {
        id: "j_dup",
        title: "Senior Backend Engineer",
        company: "Acme Labs",
        location: "Remote",
        isRemote: true,
        experience: "3 - 5 Years",
        status: "active",
        url: "https://acme.example/dup",
        createdAt: now - 3 * 3600_000,
      },
      {
        id: "j_old",
        title: "Data Engineer",
        company: "OldCorp",
        location: "Hyderabad",
        experience: "2 - 4 Years",
        status: "active",
        url: "https://oldcorp.example/1",
        createdAt: now - 10 * 24 * 3600_000,
      },
      {
        id: "j_expired",
        title: "Expired Dev",
        company: "ClosedCo",
        status: "expired",
        url: "https://closed.example/1",
        createdAt: now - 1 * 3600_000,
      },
      {
        id: "j_pending",
        title: "Unapproved Role",
        company: "PendingCo",
        status: "pending_approval",
        url: "https://pending.example/1",
        createdAt: now - 1 * 3600_000,
      },
    ];

    const drop = computeDailyJobDrop(jobs, now);
    // Excluded expired, pending, and duplicate -> 3 unique active jobs total, 2 within last 24h
    assert.equal(drop.last24hJobs.length, 2);
    assert.equal(drop.fresherJobs.length, 1);
    assert.equal(drop.experiencedJobs.some((j) => j.id === "j_exp"), true);
    assert.equal(drop.remoteJobs.some((j) => j.id === "j_exp"), true);
    assert.equal(drop.multiOpeningCompanies[0].name, "Acme Labs");
    assert.equal(drop.multiOpeningCompanies[0].count, 2);
    // Only j_exp has a verified closing deadline within 7 days
    assert.equal(drop.closingSoonJobs.length, 1);
    assert.equal(drop.closingSoonJobs[0].id, "j_exp");
    assert.equal(
      drop.jobs.some((j) => j.id === "j_expired" || j.id === "j_pending" || j.id === "j_dup"),
      false
    );
  });

  it("matches subscriber alerts configured with followedCompanies accurately", () => {
    const googleJob = {
      id: "g1",
      title: "Backend Software Engineer",
      company: "Google",
      location: "Bengaluru",
      url: "https://careers.google.com/jobs/1",
      status: "active",
    };
    const otherJob = {
      id: "o1",
      title: "Backend Software Engineer",
      company: "OtherTech",
      location: "Bengaluru",
      url: "https://other.example/jobs/1",
      status: "active",
    };

    const alert = {
      role: "Backend Engineer",
      followedCompanies: ["Google", "Atlassian"],
    };

    assert.equal(matchesSubscriberPreferences(alert, googleJob), true);
    assert.equal(matchesSubscriberPreferences(alert, otherJob), false);
  });
});

describe("Phase 1 Analytics & Referral Visit Measurement", () => {
  let restoreWindow;
  let capturedEvents;

  beforeEach(() => {
    restoreWindow = installMockBrowser("/daily-jobs");
    capturedEvents = [];
    setAnalyticsDispatcherForTesting((name, params) => {
      capturedEvents.push({ name, params });
    });
    setAnalyticsAdminMode(false, "/daily-jobs");
    resetAnalyticsDedupeForTesting();
    resetConsentPreferences();
  });

  afterEach(() => {
    setAnalyticsDispatcherForTesting(null);
    setAnalyticsAdminMode(false);
    restoreWindow();
  });

  it("resolves /daily-jobs metadata and enforces consent & admin exclusion on Phase 1 events", () => {
    assert.equal(getPageType("/daily-jobs"), "daily_jobs");
    assert.match(getDefaultRouteTitle("/daily-jobs"), /Daily Job Drop/);

    const job = { id: "j1", title: "SWE", company: "Atlassian", location: "Bengaluru" };

    // Suppressed prior to consent
    assert.equal(trackDailyJobDropView("all", 10), false);
    assert.equal(capturedEvents.length, 0);

    updateConsentPreferences({ analytics: true, ads: false });
    assert.equal(trackDailyJobDropView("freshers", 5), true);
    assert.equal(trackCompanyWatchlistToggle("Atlassian", true, "company_profile"), true);
    assert.equal(trackCompanyWatchlistToggle("Atlassian", false, "companies_directory"), true);
    assert.equal(trackJobAlertStatusChange(true, "Daily", "Frontend"), true);
    assert.equal(trackJobAlertStatusChange(false, "Weekly", "Backend"), true);
    assert.equal(trackJobShareCreated("whatsapp", job), true);
    assert.equal(
      trackShareLinkVisitIfPresent("?utm_source=whatsapp&utm_medium=social&utm_campaign=job_share", "/job/j1"),
      true
    );

    assert.deepEqual(
      capturedEvents.map((e) => e.name),
      [
        "daily_job_drop_view",
        "company_watchlist_added",
        "company_watchlist_removed",
        "job_alert_enabled",
        "job_alert_disabled",
        "job_share_created",
        "share_link_visit",
      ]
    );

    // Admin activity excluded
    setAnalyticsAdminMode(true, "/daily-jobs");
    assert.equal(trackCompanyWatchlistToggle("Google", true, "companies_directory"), false);
    assert.equal(capturedEvents.length, 7);
  });
});
