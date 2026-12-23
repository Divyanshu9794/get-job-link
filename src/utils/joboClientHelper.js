import { isValidDirectApplyUrl, sanitizeJobUrl } from "./jobClassification.js";
import { sanitizePlainText } from "./jobfoundClientHelper.js";

const MAX_POSTING_AGE_DAYS = 120;

const INTERMEDIARY_JOB_HOSTS = [
  "linkedin.com",
  "indeed.com",
  "naukri.com",
  "glassdoor.com",
  "glassdoor.co.in",
  "foundit.in",
  "shine.com",
  "timesjobs.com",
  "ziprecruiter.com",
  "jobfound.org",
];

const EXPERIENCE_LEVEL_MAP = {
  intern: "Fresher (0 - 1 Years)",
  internship: "Fresher (0 - 1 Years)",
  "entry level": "Fresher (0 - 1 Years)",
  junior: "0 - 2 Years",
  associate: "1 - 3 Years",
  "mid level": "2 - 5 Years",
  "mid-senior": "4 - 7 Years",
  senior: "5+ Years",
  lead: "7+ Years",
  staff: "7+ Years",
  principal: "8+ Years",
};

/**
 * Detects whether a raw job object follows the Jobo (connect.jobo.world) schema.
 */
export function isJoboRecord(raw) {
  if (!raw || typeof raw !== "object") return false;
  return Boolean(
    (raw.company && typeof raw.company === "object" && raw.company.name) ||
      typeof raw.apply_url === "string" ||
      Array.isArray(raw.locations) ||
      raw.qualifications?.must_have
  );
}

/**
 * Detects whether a parsed JSON payload is from the Jobo API.
 */
export function isJoboPayload(rawPayload) {
  const items = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && Array.isArray(rawPayload.jobs)
    ? rawPayload.jobs
    : [];
  return items.length > 0 && isJoboRecord(items[0]);
}

function formatCompensation(comp) {
  if (!comp || typeof comp !== "object") return "";
  const min = typeof comp.min === "number" && comp.min > 0 ? comp.min : null;
  const max = typeof comp.max === "number" && comp.max > 0 ? comp.max : null;
  if (min === null && max === null) return "";

  const currency = String(comp.currency || "").toUpperCase().trim();
  const period = String(comp.period || "yearly").toLowerCase().trim();
  const sym =
    currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "INR" ? "₹" : currency === "GBP" ? "£" : currency ? `${currency} ` : "";

  const fmt = (n) => n.toLocaleString("en-US");
  const range = min !== null && max !== null ? `${sym}${fmt(min)} - ${sym}${fmt(max)}` : `${sym}${fmt(min ?? max)}`;
  return period ? `${range} / ${period}` : range;
}

function isIntermediaryUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return INTERMEDIARY_JOB_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return true;
  }
}

function extractJoboSkills(qualifications) {
  const out = [];
  const seen = new Set();
  const groups = [
    qualifications?.must_have?.skills,
    qualifications?.preferred?.skills,
  ];
  for (const group of groups) {
    if (!Array.isArray(group)) continue;
    for (const entry of group) {
      const name = sanitizePlainText(typeof entry === "string" ? entry : entry?.name);
      if (!name || name.length > 40) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(name);
      if (out.length >= 25) return out;
    }
  }
  return out;
}

function normalizeExperience(rawLevel) {
  const key = sanitizePlainText(rawLevel).toLowerCase();
  return EXPERIENCE_LEVEL_MAP[key] || sanitizePlainText(rawLevel) || "";
}

/**
 * Normalizes a Jobo (connect.jobo.world) JSON payload into GetJobLink's staging schema.
 * Filters out stale postings (>120d), expired valid_through dates, and non-direct URLs.
 */
export function normalizeJoboPayload(rawPayload, nowIso = new Date().toISOString()) {
  const items = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && Array.isArray(rawPayload.jobs)
    ? rawPayload.jobs
    : null;

  if (!items) {
    throw new Error("Expected JSON object with a 'jobs' array or an array of Jobo job records.");
  }

  const nowMs = Date.parse(nowIso) || Date.now();
  const maxAgeMs = MAX_POSTING_AGE_DAYS * 24 * 60 * 60 * 1000;
  const validCandidates = [];
  const rejectedSamples = [];

  for (const raw of items) {
    if (!raw || typeof raw !== "object") {
      rejectedSamples.push({ title: "(invalid)", company: "(invalid)", reason: "malformed_record" });
      continue;
    }

    const title = sanitizePlainText(raw.title || raw.normalized_title);
    const company = sanitizePlainText(
      typeof raw.company === "object" ? raw.company?.name : raw.company
    );

    if (!title || !company) {
      rejectedSamples.push({ title: title || "(missing)", company: company || "(missing)", reason: "missing_title_or_company" });
      continue;
    }

    const rawApplyUrl = String(raw.apply_url || raw.listing_url || "").trim();
    if (!rawApplyUrl || !isValidDirectApplyUrl(rawApplyUrl) || isIntermediaryUrl(rawApplyUrl)) {
      rejectedSamples.push({ title, company, reason: "invalid_or_intermediary_apply_url" });
      continue;
    }

    // Check expiration
    if (raw.valid_through) {
      const expMs = Date.parse(raw.valid_through);
      if (!Number.isNaN(expMs) && expMs < nowMs) {
        rejectedSamples.push({ title, company, reason: "expired_valid_through" });
        continue;
      }
    }

    // Reject stale postings (e.g. 2018 legacy records)
    const postedRaw = raw.date_posted || raw.updated_at || raw.created_at || "";
    const postedMs = postedRaw ? Date.parse(postedRaw) : NaN;
    if (!Number.isNaN(postedMs) && nowMs - postedMs > maxAgeMs) {
      rejectedSamples.push({ title, company, reason: "stale_posting" });
      continue;
    }

    const firstLoc = Array.isArray(raw.locations) && raw.locations[0] ? raw.locations[0] : {};
    const country = sanitizePlainText(firstLoc.country);
    const locationStr = sanitizePlainText(firstLoc.location || [firstLoc.city, firstLoc.region, country].filter(Boolean).join(", "));
    const workplaceRaw = sanitizePlainText(raw.workplace_type).toLowerCase();
    const isRemote =
      workplaceRaw === "remote" ||
      /\bremote\b/i.test(locationStr) ||
      /\bremote\b/i.test(title);

    const isIndia =
      country.toLowerCase() === "india" ||
      /\bindia\b|\bbengaluru\b|\bbangalore\b|\bhyderabad\b|\bpune\b|\bmumbai\b|\bnoida\b|\bgurugram\b|\bchennai\b/i.test(
        locationStr
      );

    const category = isRemote ? "remote" : isIndia ? "india" : "world";
    const skills = extractJoboSkills(raw.qualifications);
    const salary = formatCompensation(raw.compensation);
    const cleanApplyUrl = sanitizeJobUrl(rawApplyUrl);

    const rawId = sanitizePlainText(raw.id || raw.external_id);
    const safeSlugId = rawId
      ? rawId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80)
      : `${company}_${title}`.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 80);
    const externalId = `jobo_${safeSlugId}`;

    validCandidates.push({
      id: externalId,
      externalId,
      source: "jobo",
      sourcePlatform: sanitizePlainText(raw.source) || "jobo",
      sourceJobId: rawId || externalId,
      title,
      company,
      companyLogo: typeof raw.company === "object" ? String(raw.company?.logo_url || "").trim() : "",
      companyWebsite: typeof raw.company === "object" ? String(raw.company?.website || "").trim() : "",
      location: locationStr || (isRemote ? "Remote" : country || "Global"),
      country,
      category,
      isRemote,
      workMode: workplaceRaw === "remote" ? "Remote" : workplaceRaw === "hybrid" ? "Hybrid" : workplaceRaw === "on-site" ? "Onsite" : "",
      jobType: sanitizePlainText(raw.employment_type) || "Full-time",
      experience: normalizeExperience(raw.experience_level),
      salary,
      skills,
      description: sanitizePlainText(raw.description || raw.summary),
      jd: sanitizePlainText(raw.description || raw.summary),
      summary: sanitizePlainText(raw.summary),
      url: cleanApplyUrl,
      applyUrl: cleanApplyUrl,
      applicationUrl: cleanApplyUrl,
      originalSourceUrl: String(raw.listing_url || cleanApplyUrl).trim(),
      postedAt: !Number.isNaN(postedMs) ? new Date(postedMs).toISOString() : nowIso,
      fetchedAt: nowIso,
      domain: sanitizePlainText(raw.occupation?.subcategory || raw.occupation?.category) || "Engineering",
      status: "pending_approval",
      uncertain: !isIndia && !isRemote,
    });
  }

  return {
    totalFetched: items.length,
    validCandidates,
    rejectedSamples,
  };
}
