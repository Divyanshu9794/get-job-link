import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeCanonicalUrl,
  buildBreadcrumbJsonLd,
  parseJobLocationParts,
  isJobExpired,
  extractStructuredSalary,
  extractEmployerSameAs,
  mapEmploymentType,
  buildJobPostingJsonLd,
} from "../seoHelpers.js";
import {
  isFresherJob,
  validateJobRecord,
  isValidDirectApplyUrl,
} from "../jobClassification.js";
import { extractExperienceFromText, isJobDuplicate } from "../jobFetchEngine.js";
import { resolveSeoCategory } from "../../data/seoCategories.js";
import {
  trackHomepageView,
  trackJobListView,
  trackSearchJobs,
  trackFilterJobs,
  trackSaveJob,
  trackAuthEvent,
  trackResumeUpload,
  trackCreateJobAlert,
  trackReturnToJob,
} from "../gaAnalytics.js";
import { buildSitemapXml } from "../../../scripts/generate-sitemap.js";

test("normalizeCanonicalUrl prevents double-origin bugs and strips query params", () => {
  assert.equal(normalizeCanonicalUrl("/"), "https://getjoblink.in/");
  assert.equal(normalizeCanonicalUrl("https://getjoblink.inhttps://getjoblink.in/companies"), "https://getjoblink.in/companies");
  assert.equal(normalizeCanonicalUrl("/jobs/india/?q=react&exp=fresher"), "https://getjoblink.in/jobs/india");
  assert.equal(normalizeCanonicalUrl("https://getjoblink.in/salary-benchmark#faq"), "https://getjoblink.in/salary-benchmark");
});

test("parseJobLocationParts resolves India, US, UK, and Germany accurately without hardcoding IN", () => {
  const sf = parseJobLocationParts("San Francisco, CA, USA", false, "world");
  assert.equal(sf.addressCountry, "US");
  assert.equal(sf.addressLocality, "San Francisco");

  const blr = parseJobLocationParts("Bengaluru, Karnataka, India", false, "india");
  assert.equal(blr.addressCountry, "IN");
  assert.equal(blr.addressLocality, "Bengaluru");

  const berlin = parseJobLocationParts("Berlin, Germany", false, "world");
  assert.equal(berlin.addressCountry, "DE");
  assert.equal(berlin.addressLocality, "Berlin");
});

test("isJobExpired rejects closed/expired statuses and past validThrough dates", () => {
  const now = new Date("2026-12-05T00:00:00Z").getTime();
  assert.equal(isJobExpired({ status: "expired" }, now), true);
  assert.equal(isJobExpired({ status: "closed" }, now), true);
  assert.equal(isJobExpired({ isExpired: true }, now), true);
  assert.equal(isJobExpired({ validThrough: "2026-11-01" }, now), true);
  assert.equal(isJobExpired({ status: "active", validThrough: "2026-12-20" }, now), false);
});

test("buildJobPostingJsonLd generates Google-compliant schema without fabricated GetJobLink sameAs", () => {
  const job = {
    id: "abc123",
    title: "Senior Backend Engineer",
    company: "Razorpay",
    location: "Bengaluru, India",
    category: "india",
    jobType: "Part-Time",
    salary: "24-36 LPA",
    date: "2026-12-01",
    validThrough: "2027-01-15",
    url: "https://boards.greenhouse.io/razorpay/jobs/12345",
    jd: "We are hiring a Senior Backend Engineer to scale distributed payments infrastructure using Go and PostgreSQL.",
  };

  const schema = buildJobPostingJsonLd(job, { isRemote: false, description: job.jd, applyUrl: job.url });
  assert.ok(schema);
  assert.equal(schema["@type"], "JobPosting");
  assert.equal(schema.employmentType, "PART_TIME");
  assert.equal(schema.datePosted, "2026-12-01");
  assert.equal(schema.validThrough, "2027-01-15");
  assert.equal(schema.hiringOrganization.sameAs, undefined); // Greenhouse shared host omitted
  assert.equal(schema.jobLocation.address.addressCountry, "IN");
  assert.equal(schema.baseSalary.currency, "INR");
  assert.equal(schema.baseSalary.value.minValue, 2400000);
  assert.equal(schema.baseSalary.value.maxValue, 3600000);
  assert.equal(schema.directApply, true);

  // Direct corporate career portal keeps sameAs
  assert.equal(extractEmployerSameAs("https://careers.razorpay.com/jobs/123"), "https://careers.razorpay.com");

  // Expired jobs omit JobPosting schema completely
  assert.equal(buildJobPostingJsonLd({ ...job, status: "expired" }, { description: job.jd }), null);
});

test("extractStructuredSalary avoids inventing values for non-numeric copy", () => {
  assert.equal(extractStructuredSalary("Competitive"), undefined);
  assert.equal(extractStructuredSalary("Not Disclosed"), undefined);
  const usd = extractStructuredSalary("$120k - $160k /yr");
  assert.equal(usd.currency, "USD");
  assert.equal(usd.value.minValue, 120000);
  assert.equal(usd.value.maxValue, 160000);
  assert.equal(mapEmploymentType("Contract"), "CONTRACTOR");
});

test("Senior/Principal roles never leak into fresher classification & invalid apply URLs fail validation", () => {
  assert.equal(isFresherJob({ title: "Principal Systems Architect", experience: "More than 0 year" }), false);
  assert.equal(isFresherJob({ title: "Senior Frontend Engineer", experience: "0-1 Years" }), false);
  assert.equal(isFresherJob({ title: "Software Engineer Graduate", experience: "Fresher (0 - 1 Years)" }), true);

  assert.equal(extractExperienceFromText("Principal Engineer", "Build backend architecture"), "More than 4 years");
  assert.equal(extractExperienceFromText("Software Engineer", "Clean React and API code"), "Experience Not Specified");

  assert.equal(isValidDirectApplyUrl("https://boards.greenhouse.io/company/jobs/1"), true);
  assert.equal(isValidDirectApplyUrl("javascript:alert(1)"), false);
  assert.equal(isValidDirectApplyUrl("https://example.com/job"), false);

  const check = validateJobRecord({ title: "SDE", company: "Acme", url: "#" });
  assert.equal(check.valid, false);
});

test("isJobDuplicate strips tracking query parameters when matching apply URLs", () => {
  const existing = [{ title: "Backend Engineer", company: "Stripe", url: "https://stripe.com/jobs/123?utm_source=abc" }];
  assert.equal(
    isJobDuplicate({ title: "Backend Engineer", company: "Stripe", url: "https://stripe.com/jobs/123?gh_src=xyz" }, existing),
    true
  );
});

test("resolveSeoCategory prevents silent soft-404 fallbacks and keeps India canonical hierarchy clean", () => {
  assert.equal(resolveSeoCategory("does-not-exist"), null);
  assert.equal(resolveSeoCategory("software-engineer", false).canonicalPath, "/jobs/software-engineer");
  assert.equal(resolveSeoCategory("software-engineer", true).canonicalPath, "/jobs/india/software-engineer");
  assert.equal(resolveSeoCategory("bengaluru", true).canonicalPath, "/jobs/bengaluru");
  assert.equal(resolveSeoCategory("engineering", false).resolvedSlug, "software-engineer");
});

test("GA4 tracking helpers execute cleanly in SSR/Node without throwing", () => {
  assert.doesNotThrow(() => {
    trackHomepageView("india");
    trackJobListView({ listName: "/jobs/india", category: "india", resultCount: 25 });
    trackSearchJobs("react", 10, "/");
    trackFilterJobs({ experience: "fresher" }, 12, "india");
    trackSaveJob({ id: "j1", title: "SDE", company: "Stripe" }, true);
    trackSaveJob({ id: "j1", title: "SDE", company: "Stripe" }, false);
    trackAuthEvent("sign_up", "google");
    trackResumeUpload("pdf", "ats_checker");
    trackCreateJobAlert("React Developer", "Daily");
    trackReturnToJob({ id: "j1", company: "Stripe" }, 18);
  });
});

test("buildSitemapXml deduplicates and formats valid XML sitemap entries", () => {
  const xml = buildSitemapXml([
    { path: "/", lastmod: "2026-12-05", changefreq: "daily", priority: "1.0" },
    { path: "/", lastmod: "2026-12-05", changefreq: "daily", priority: "1.0" },
    { path: "/jobs/software-engineer", lastmod: "2026-12-05", changefreq: "daily", priority: "0.85" },
  ]);
  assert.match(xml, /https:\/\/getjoblink\.in\//);
  assert.match(xml, /https:\/\/getjoblink\.in\/jobs\/software-engineer/);
  assert.equal(xml.match(/<loc>https:\/\/getjoblink\.in\/<\/loc>/g).length, 1);
  assert.ok(buildBreadcrumbJsonLd([{ name: "Home", url: "/" }]));
});
