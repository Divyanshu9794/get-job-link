const JOBFOUND_API_URL = "https://jobfound.org/api/jobs";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB strict safety limit
const DEFAULT_CONFIG = {
  sourceId: "jobfound",
  sourceName: "Jobfound",
  apiEndpoint: JOBFOUND_API_URL,
  enabled: true,
  scheduleIntervalHours: 6,
  pageLimit: 50,
  maxPages: 2,
  maxJobsPerRun: 50,
  countryFilter: "", // e.g. "" (all), "India", "USA", "UK"
  domainFilter: "Software Engineer",
  autoPublishVerified: false, // keeps Pending Approval workflow safe by default
  requestTimeoutMs: 10000,
  crawlDelayMs: 1100,
};

const NON_TECH_KEYWORDS = [
  "sales", "account executive", "business development", "telecaller", "cold call",
  "human resources", "recruiter", "talent acquisition", "payroll", "benefits",
  "marketing", "seo specialist", "social media manager", "content writer", "copywriter",
  "customer service", "customer support", "call center", "virtual assistant",
  "data entry", "receptionist", "executive assistant", "office admin",
  "accounting", "bookkeeper", "chartered accountant", "tax",
  "nurse", "medical", "doctor", "pharmacist", "healthcare", "clinical", "therapist",
  "driver", "delivery", "warehouse", "forklift", "mechanic", "technician",
  "cashier", "retail", "store manager", "housekeeping", "security guard", "chef",
];

const TECH_ROLE_KEYWORDS = [
  "software", "engineer", "developer", "programmer", "architect", "devops", "sre",
  "frontend", "front-end", "backend", "back-end", "full stack", "full-stack", "fullstack",
  "react", "node", "python", "java", "golang", "rust", "typescript", "javascript",
  "android", "ios", "mobile", "flutter", "cloud", "kubernetes", "docker", "terraform",
  "data engineer", "data analyst", "data scientist", "machine learning", "ai engineer", "llm",
  "qa", "sdet", "automation engineer", "security engineer", "cybersecurity", "embedded",
  "firmware", "systems engineer", "database", "platform engineer", "ui engineer", "tech lead",
];

const SPAM_PATTERNS = [
  /earn\s*\$\d+\s*(?:per\s*day|weekly|fast)/i,
  /no\s*experience\s*required.*guaranteed\s*income/i,
  /registration\s*fee|security\s*deposit|pay\s*to\s*apply/i,
  /telegram\s*me|whatsapp\s*on\s*\+?\d{8,}/i,
];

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

const INDIAN_HINTS = [
  "india", "bengaluru", "bangalore", "hyderabad", "pune", "mumbai", "delhi",
  "noida", "gurugram", "gurgaon", "chennai", "kolkata", "ahmedabad", "kochi",
  "jaipur", "indore", "chandigarh", "thiruvananthapuram", "vadodara", "karnataka",
  "maharashtra", "telangana", "tamil nadu",
];

const WORLD_HINTS = [
  "usa", "united states", "u.s.", "canada", "uk", "united kingdom", "london",
  "germany", "berlin", "munich", "europe", "singapore", "australia", "dubai",
  "uae", "ireland", "netherlands", "france", "japan", "san francisco", "new york",
  "seattle", "austin", "boston", "toronto",
];

const SENIOR_TITLE_REGEX =
  /\b(senior|sr\.?|staff|principal|lead|architect|director|manager|head of|vp|vice president|iii|iv)\b/i;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Strips HTML tags, scripts, styles, and control characters from untrusted third-party text.
 */
function sanitizePlainText(raw) {
  if (raw === null || raw === undefined) return "";
  return String(raw)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeToken(val = "") {
  return String(val || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Validates HTTP(S) URLs and prevents javascript:/data: or localhost/placeholder links.
 */
function isValidApplyUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === "#" || /^(javascript|data|vbscript):/i.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (!["http:", "https:"].includes(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".") || host === "example.com" || host === "localhost") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Rewrites external apply URLs to carry source=getjoblink.in attribution.
 */
function withGetJobLinkSource(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (!["http:", "https:"].includes(parsed.protocol)) return trimmed;
    parsed.searchParams.set("source", "getjoblink.in");
    if (String(parsed.searchParams.get("utm_source") || "").toLowerCase().includes("jobfound")) {
      parsed.searchParams.set("utm_source", "getjoblink.in");
    }
    return parsed.href;
  } catch {
    return trimmed;
  }
}

/**
 * Strips tracking query parameters for canonical duplicate detection without mutating domain/path.
 */
function canonicalizeApplyUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  try {
    const parsed = new URL(rawUrl.trim());
    const paramsToDrop = [
      "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
      "source", "gh_src", "ref", "refid", "trackingid", "alternatechannel",
      "ebp", "trk", "fbclid", "gclid",
    ];
    for (const key of [...parsed.searchParams.keys()]) {
      if (paramsToDrop.includes(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    let cleanPath = parsed.pathname.replace(/\/+$/, "") || "/";
    const search = parsed.searchParams.toString();
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${cleanPath}${search ? `?${search}` : ""}`;
  } catch {
    return String(rawUrl || "").trim().toLowerCase();
  }
}

function isIntermediaryApplyHost(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return INTERMEDIARY_JOB_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return true;
  }
}

function isTechRelevantJob(title = "", domain = "", description = "") {
  const t = String(title || "").toLowerCase();
  const d = String(domain || "").toLowerCase();
  const desc = String(description || "").toLowerCase();

  if (NON_TECH_KEYWORDS.some((kw) => t.includes(kw))) {
    return false;
  }
  if (TECH_ROLE_KEYWORDS.some((kw) => t.includes(kw) || d.includes(kw))) {
    return true;
  }
  return /\b(api|microservices|sql|react|python|java|docker|kubernetes|cloud|software engineering)\b/i.test(desc);
}

function classifyRegion(location = "", country = "", isRemote = false) {
  if (isRemote) return "remote";
  const combined = `${location} ${country}`.toLowerCase();
  if (WORLD_HINTS.some((kw) => combined.includes(kw))) return "world";
  if (INDIAN_HINTS.some((kw) => combined.includes(kw))) return "india";
  return "world";
}

function mapJobfoundExperience(rawExp = "", title = "") {
  const exp = String(rawExp || "").trim();
  const expLower = exp.toLowerCase();
  const isSenior = SENIOR_TITLE_REGEX.test(String(title || ""));

  if (!exp) return "";
  if (expLower.includes("intern")) return "Internship";
  if (!isSenior && (expLower === "0" || expLower === "0-1" || expLower.includes("fresher") || expLower.includes("entry"))) {
    return "Fresher (0 - 1 Years)";
  }
  if (expLower === "1-2" || expLower === "1-3") return "1 - 3 Years";
  if (expLower === "2-4" || expLower === "2-5") return "2 - 4 Years";
  if (expLower === "3-5") return "3 - 5 Years";
  if (isSenior || expLower.includes("5+") || expLower.includes("5-")) return "More than 4 years";
  return exp;
}

function mapJobfoundEmploymentType(rawType = "", title = "") {
  const lower = `${rawType || ""} ${title || ""}`.toLowerCase();
  if (lower.includes("intern")) return "Internship";
  if (lower.includes("contract")) return "Contract";
  if (lower.includes("part-time") || lower.includes("part time")) return "Part Time";
  if (lower.includes("full-time") || lower.includes("full time")) return "Full Time";
  return sanitizePlainText(rawType);
}

/**
 * Normalizes a raw Jobfound API object into GetJobLink's job schema.
 * Never fabricates missing salary, skills, dates, location, or employment type.
 */
function normalizeJobfoundRecord(raw, nowIso = new Date().toISOString()) {
  if (!raw || typeof raw !== "object") return null;

  const sourceJobId = sanitizePlainText(raw.$id || raw.id);
  const title = sanitizePlainText(raw.title);
  const company = sanitizePlainText(raw.companyName || raw.company);
  const slug = sanitizePlainText(raw.slug);
  const rawLocation = sanitizePlainText(raw.location);
  const country = sanitizePlainText(raw.country);
  const workplaceType = sanitizePlainText(raw.workplaceType).toLowerCase();
  const isRemote =
    workplaceType === "remote" ||
    /\bremote\b/i.test(rawLocation) ||
    /\bremote\b/i.test(title) ||
    /global remote/i.test(country);

  const location = rawLocation || (isRemote ? (country ? `Remote (${country})` : "Remote") : country || "");
  const category = classifyRegion(rawLocation, country, isRemote);

  const description = sanitizePlainText(raw.description);
  const applyUrl = withGetJobLinkSource(raw.applyUrl);
  const originalSourceUrl = slug ? `https://jobfound.org/job/${slug}` : "https://jobfound.org";

  const skillsArray = Array.isArray(raw.skills)
    ? raw.skills.map(sanitizePlainText).filter(Boolean)
    : typeof raw.skills === "string"
    ? raw.skills.split(",").map(sanitizePlainText).filter(Boolean)
    : [];

  const postedAtRaw = raw.postedAt ? String(raw.postedAt).trim() : "";
  const parsedPostedMs = postedAtRaw ? new Date(postedAtRaw).getTime() : NaN;
  const validPostedIso = !isNaN(parsedPostedMs) ? new Date(parsedPostedMs).toISOString() : null;
  const dateStr = validPostedIso ? validPostedIso.split("T")[0] : null;

  const expiresAtRaw = raw.expiresAt ? String(raw.expiresAt).trim() : "";
  const parsedExpiryMs = expiresAtRaw ? new Date(expiresAtRaw).getTime() : NaN;
  const validExpiresIso = !isNaN(parsedExpiryMs) ? new Date(parsedExpiryMs).toISOString() : null;

  const experience = mapJobfoundExperience(raw.experience, title);
  const jobType = mapJobfoundEmploymentType(raw.jobType, title);
  const salary = sanitizePlainText(raw.salary);
  const domain = sanitizePlainText(raw.domain) || "Engineering";

  return {
    sourceId: "jobfound",
    sourceName: "Jobfound",
    sourceJobId,
    externalId: sourceJobId ? `jobfound_${sourceJobId}` : "",
    sourceAttribution: ["Jobfound"],
    originalSourceUrl,
    title,
    company,
    location,
    country,
    workplaceType: workplaceType || "",
    isRemote,
    category,
    jobType,
    employmentType: jobType,
    experience,
    experienceLevel: experience,
    salary,
    domain,
    skills: skillsArray.join(", "),
    requiredSkills: skillsArray,
    description,
    jd: description,
    url: applyUrl,
    applyUrl,
    applicationUrl: applyUrl,
    postedAt: validPostedIso,
    sourceCreatedAt: validPostedIso,
    date: dateStr,
    createdAt: !isNaN(parsedPostedMs) ? parsedPostedMs : Date.now(),
    expiresAt: validExpiresIso,
    validThrough: validExpiresIso,
    fetchedAt: nowIso,
    lastVerifiedAt: nowIso,
    isBlurred: Boolean(raw.isBlurred),
    jobStatus: "pending_approval",
    status: "pending_approval",
  };
}

/**
 * Validates normalized Jobfound record for quality, expiration, safety, and tech relevance.
 */
function validateJobfoundCandidate(job, nowMs = Date.now()) {
  if (!job) {
    return { valid: false, reason: "malformed_record" };
  }
  if (job.isBlurred) {
    return { valid: false, reason: "blurred_listing" };
  }
  if (!job.sourceJobId) {
    return { valid: false, reason: "missing_source_job_id" };
  }
  if (!job.title || job.title.length < 2) {
    return { valid: false, reason: "missing_title" };
  }
  if (!job.company || job.company.length < 2) {
    return { valid: false, reason: "missing_company" };
  }
  if (!job.description || job.description.length < 25) {
    return { valid: false, reason: "description_too_short" };
  }
  if (SPAM_PATTERNS.some((rx) => rx.test(`${job.title} ${job.description}`))) {
    return { valid: false, reason: "spam_detected" };
  }
  if (!isValidApplyUrl(job.applyUrl)) {
    return { valid: false, reason: "invalid_apply_url" };
  }
  if (isIntermediaryApplyHost(job.applyUrl) && new URL(job.applyUrl).hostname.includes("jobfound.org")) {
    return { valid: false, reason: "missing_external_apply_url" };
  }
  if (!job.location && !job.country && !job.isRemote) {
    return { valid: false, reason: "unusable_location" };
  }
  if (job.expiresAt) {
    const expMs = new Date(job.expiresAt).getTime();
    if (!isNaN(expMs) && expMs < nowMs) {
      return { valid: false, reason: "expired_job" };
    }
  }
  if (!isTechRelevantJob(job.title, job.domain, job.description)) {
    return { valid: false, reason: "non_technology_role" };
  }

  const uncertain = isIntermediaryApplyHost(job.applyUrl) || !job.location;
  return { valid: true, uncertain };
}

/**
 * Multi-signal cross-source duplicate index covering sourceJobId, canonical URL, and normalized company/title/location.
 */
function buildDeduplicationIndex(existingDocs = []) {
  const bySourceJobId = new Map();
  const byCanonicalUrl = new Map();
  const byCompanyTitleLoc = new Map();
  const byCompanyTitle = new Map();

  for (const doc of existingDocs) {
    if (!doc) continue;
    const extId = String(doc.externalId || "").trim();
    const srcJobId = String(doc.sourceJobId || "").trim();
    if (extId) bySourceJobId.set(extId, doc);
    if (srcJobId) bySourceJobId.set(`jobfound_${srcJobId}`, doc);

    const canonUrl = canonicalizeApplyUrl(doc.url || doc.applyUrl || doc.applicationUrl || "");
    if (canonUrl) byCanonicalUrl.set(canonUrl, doc);

    const c = normalizeToken(doc.company);
    const t = normalizeToken(doc.title);
    const l = normalizeToken(doc.location);
    if (c && t) {
      if (l) byCompanyTitleLoc.set(`${c}|${t}|${l}`, doc);
      byCompanyTitle.set(`${c}|${t}`, doc);
    }
  }

  return { bySourceJobId, byCanonicalUrl, byCompanyTitleLoc, byCompanyTitle };
}

function findDuplicateMatch(candidate, index) {
  if (!candidate || !index) return null;

  if (candidate.externalId && index.bySourceJobId.has(candidate.externalId)) {
    return { matchedDoc: index.bySourceJobId.get(candidate.externalId), signal: "source_job_id" };
  }

  const canonUrl = canonicalizeApplyUrl(candidate.applyUrl);
  if (canonUrl && index.byCanonicalUrl.has(canonUrl)) {
    return { matchedDoc: index.byCanonicalUrl.get(canonUrl), signal: "canonical_apply_url" };
  }

  const c = normalizeToken(candidate.company);
  const t = normalizeToken(candidate.title);
  const l = normalizeToken(candidate.location);
  if (c && t) {
    if (l && index.byCompanyTitleLoc.has(`${c}|${t}|${l}`)) {
      return { matchedDoc: index.byCompanyTitleLoc.get(`${c}|${t}|${l}`), signal: "company_title_location" };
    }
    const ctMatch = index.byCompanyTitle.get(`${c}|${t}`);
    if (ctMatch && (candidate.isRemote || ctMatch.isRemote || !l || !normalizeToken(ctMatch.location))) {
      return { matchedDoc: ctMatch, signal: "company_title" };
    }
  }

  return null;
}

function indexCandidateInMemory(candidate, index) {
  if (candidate.externalId) index.bySourceJobId.set(candidate.externalId, candidate);
  const canonUrl = canonicalizeApplyUrl(candidate.applyUrl);
  if (canonUrl) index.byCanonicalUrl.set(canonUrl, candidate);
  const c = normalizeToken(candidate.company);
  const t = normalizeToken(candidate.title);
  const l = normalizeToken(candidate.location);
  if (c && t) {
    if (l) index.byCompanyTitleLoc.set(`${c}|${t}|${l}`, candidate);
    index.byCompanyTitle.set(`${c}|${t}`, candidate);
  }
}

/**
 * Safely computes non-destructive enrichment updates on an existing published job when Jobfound also lists it.
 */
function buildDuplicateEnrichmentUpdate(existingDoc, candidate, nowIso) {
  if (!existingDoc?.id) return null;
  const updates = {
    lastVerifiedAt: nowIso,
  };

  const existingAttrib = Array.isArray(existingDoc.sourceAttribution)
    ? existingDoc.sourceAttribution
    : existingDoc.sourceName
    ? [existingDoc.sourceName]
    : [];
  if (!existingAttrib.includes("Jobfound")) {
    updates.sourceAttribution = [...existingAttrib, "Jobfound"];
  }

  // Only fill missing optional fields; never overwrite existing salary/url/createdAt
  const existingSalary = String(existingDoc.salary || "").trim().toLowerCase();
  if ((!existingSalary || existingSalary === "competitive") && candidate.salary && candidate.salary.toLowerCase() !== "competitive") {
    updates.salary = candidate.salary;
  }

  const existingSkills = Array.isArray(existingDoc.requiredSkills) ? existingDoc.requiredSkills : [];
  if (existingSkills.length === 0 && Array.isArray(candidate.requiredSkills) && candidate.requiredSkills.length > 0) {
    updates.skills = candidate.skills;
    updates.requiredSkills = candidate.requiredSkills;
  }

  // Never downgrade a direct corporate ATS link to an intermediary board link
  if (isIntermediaryApplyHost(existingDoc.url || existingDoc.applyUrl || "") && !isIntermediaryApplyHost(candidate.applyUrl)) {
    updates.url = candidate.applyUrl;
    updates.applyUrl = candidate.applyUrl;
    updates.applicationUrl = candidate.applyUrl;
  }

  return updates;
}

/**
 * Requests a single Jobfound API page with timeout, size guard, rate-limit handling, and exponential backoff.
 */
async function fetchJobfoundPage({
  page = 1,
  limit = 50,
  countryFilter = "",
  domainFilter = "Software Engineer",
  timeoutMs = 10000,
  fetchImpl = globalThis.fetch,
  maxRetries = 2,
}) {
  if (typeof fetchImpl !== "function") {
    throw new Error("Fetch API is unavailable in this Node runtime.");
  }

  const url = new URL(JOBFOUND_API_URL);
  url.searchParams.set("page", String(Math.max(1, Number(page) || 1)));
  url.searchParams.set("limit", String(Math.min(100, Math.max(1, Number(limit) || 50))));
  if (countryFilter && countryFilter.toLowerCase() !== "all") {
    url.searchParams.set("country", countryFilter);
  }
  if (domainFilter && domainFilter.toLowerCase() !== "all") {
    url.searchParams.set("domain", domainFilter);
  }

  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "GetJobLink-JobSync/1.0 (+https://getjoblink.in)",
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
        const retryAfterSec = Number(res.headers?.get?.("retry-after") || "0");
        const backoffMs = retryAfterSec > 0 ? Math.min(retryAfterSec * 1000, 8000) : 800 * Math.pow(2, attempt);
        lastErr = new Error(`Jobfound API responded with HTTP ${res.status}`);
        lastErr.statusCode = res.status;
        if (attempt < maxRetries) {
          await sleep(backoffMs);
          continue;
        }
        throw lastErr;
      }

      if (!res.ok) {
        const err = new Error(`Jobfound API responded with HTTP ${res.status}`);
        err.statusCode = res.status;
        throw err;
      }

      const rawText = await res.text();
      if (Buffer.byteLength(rawText, "utf8") > MAX_RESPONSE_BYTES) {
        throw new Error("Jobfound API response exceeded 2MB safety cap.");
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new Error("Jobfound API returned malformed JSON.");
      }

      if (!parsed || !Array.isArray(parsed.jobs)) {
        throw new Error("Jobfound API JSON missing expected 'jobs' array.");
      }

      return parsed;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err?.name === "AbortError" ? new Error(`Jobfound API request timed out after ${timeoutMs}ms`) : err;
      if (attempt < maxRetries && !err?.message?.includes("malformed JSON")) {
        await sleep(600 * Math.pow(2, attempt));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

/**
 * Tests connectivity and API contract conformance against GET https://jobfound.org/api/jobs.
 */
async function testJobfoundConnection({ fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  const startedAt = Date.now();
  const payload = await fetchJobfoundPage({
    page: 1,
    limit: 5,
    countryFilter: "",
    domainFilter: "Software Engineer",
    timeoutMs,
    fetchImpl,
    maxRetries: 1,
  });

  return {
    ok: true,
    endpoint: JOBFOUND_API_URL,
    latencyMs: Date.now() - startedAt,
    totalAvailable: Number(payload.total || 0),
    sampleCount: payload.jobs.length,
    sampleTitle: payload.jobs[0]?.title || null,
    hasMore: Boolean(payload.hasMore),
    testedAt: new Date().toISOString(),
  };
}

/**
 * End-to-end Jobfound ingestion orchestration for Cloud Functions & server Dev middleware.
 */
async function runJobfoundFetch({
  db,
  adminModule,
  fetchImpl = globalThis.fetch,
  trigger = "manual",
  configOverrides = {},
} = {}) {
  if (!db) {
    throw new Error("Firestore instance is required for runJobfoundFetch.");
  }

  const executionId = `jf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startTimeIso = new Date().toISOString();
  const startMs = Date.now();

  const sourceRef = db.collection("job_sources").doc("jobfound");
  const snap = await sourceRef.get();
  const storedConfig = snap.exists ? snap.data() : {};
  const config = {
    ...DEFAULT_CONFIG,
    ...storedConfig,
    ...configOverrides,
  };

  if (trigger === "scheduled" && config.enabled === false) {
    return {
      skipped: true,
      reason: "source_disabled",
      executionId,
    };
  }

  // Acquire distributed lock via Firestore transaction to avoid overlapping runs
  const LOCK_TTL_MS = 5 * 60 * 1000;
  let lockAcquired = false;
  await db.runTransaction(async (tx) => {
    const freshSnap = await tx.get(sourceRef);
    const data = freshSnap.exists ? freshSnap.data() : {};
    const existingLockExp = Number(data.lockExpiresAt || 0);
    if (data.runningRunId && existingLockExp > Date.now()) {
      return;
    }
    lockAcquired = true;
    tx.set(
      sourceRef,
      {
        sourceId: "jobfound",
        sourceName: "Jobfound",
        apiEndpoint: JOBFOUND_API_URL,
        enabled: config.enabled !== false,
        runningRunId: executionId,
        lockExpiresAt: Date.now() + LOCK_TTL_MS,
        lastAttemptedFetchAt: startTimeIso,
        lastStatus: "running",
      },
      { merge: true }
    );
  });

  if (!lockAcquired) {
    return {
      skipped: true,
      reason: "concurrent_run_in_progress",
      executionId,
    };
  }

  const stats = {
    sourceName: "Jobfound",
    sourceId: "jobfound",
    executionId,
    trigger,
    startTime: startTimeIso,
    endTime: null,
    durationMs: 0,
    totalFetched: 0,
    successfullyProcessed: 0,
    newlyDiscovered: 0,
    duplicatesSkipped: 0,
    invalidRejected: 0,
    pendingApproval: 0,
    published: 0,
    failedRecords: 0,
    errorDetails: null,
    rejectedSamples: [],
    duplicateSamples: [],
    status: "success",
  };

  try {
    // Load lightweight deduplication index from existing live jobs + staging_jobs
    const [liveSnap, stagingSnap] = await Promise.all([
      db.collection("jobs").select(
        "externalId", "sourceJobId", "url", "applyUrl", "applicationUrl",
        "company", "title", "location", "isRemote", "salary",
        "requiredSkills", "skills", "sourceName", "sourceAttribution"
      ).get(),
      db.collection("staging_jobs").select(
        "externalId", "sourceJobId", "url", "applyUrl", "company", "title", "location", "isRemote"
      ).get(),
    ]);

    const liveDocs = liveSnap.docs.map((d) => ({ id: d.id, _collection: "jobs", ...d.data() }));
    const stagingDocs = stagingSnap.docs.map((d) => ({ id: d.id, _collection: "staging_jobs", ...d.data() }));
    const dedupIndex = buildDeduplicationIndex([...liveDocs, ...stagingDocs]);

    const cursorMs = config.lastPostedAtCursor ? new Date(config.lastPostedAtCursor).getTime() : 0;
    const incrementalCutoffMs = cursorMs > 0 ? cursorMs - 10 * 60 * 1000 : 0; // 10 min safety overlap

    let newestPostedIso = config.lastPostedAtCursor || null;
    let newestPostedMs = cursorMs || 0;

    const maxPages = Math.min(5, Math.max(1, Number(config.maxPages) || 2));
    const pageLimit = Math.min(100, Math.max(5, Number(config.pageLimit) || 50));
    const maxJobsPerRun = Math.min(200, Math.max(1, Number(config.maxJobsPerRun) || 50));
    const crawlDelayMs = Math.max(1000, Number(config.crawlDelayMs) || 1100);

    const newStagingRecords = [];
    const newPublishRecords = [];
    const duplicateUpdates = [];

    for (let page = 1; page <= maxPages; page++) {
      if (stats.newlyDiscovered >= maxJobsPerRun) break;

      if (page > 1) {
        await sleep(crawlDelayMs);
      }

      const payload = await fetchJobfoundPage({
        page,
        limit: pageLimit,
        countryFilter: config.countryFilter,
        domainFilter: config.domainFilter,
        timeoutMs: config.requestTimeoutMs,
        fetchImpl,
      });

      const batch = payload.jobs || [];
      if (batch.length === 0) break;

      let allOlderThanCursorAndSeen = true;

      for (const raw of batch) {
        stats.totalFetched++;
        if (stats.newlyDiscovered >= maxJobsPerRun) break;

        try {
          const normalized = normalizeJobfoundRecord(raw, startTimeIso);
          if (!normalized) {
            stats.invalidRejected++;
            continue;
          }

          const postedMs = normalized.postedAt ? new Date(normalized.postedAt).getTime() : 0;
          if (postedMs > newestPostedMs) {
            newestPostedMs = postedMs;
            newestPostedIso = normalized.postedAt;
          }
          if (!incrementalCutoffMs || postedMs >= incrementalCutoffMs) {
            allOlderThanCursorAndSeen = false;
          }

          const dupMatch = findDuplicateMatch(normalized, dedupIndex);
          if (dupMatch) {
            stats.duplicatesSkipped++;
            if (stats.duplicateSamples.length < 25) {
              stats.duplicateSamples.push({
                title: normalized.title,
                company: normalized.company,
                signal: dupMatch.signal,
              });
            }
            if (dupMatch.matchedDoc?._collection === "jobs") {
              const enrich = buildDuplicateEnrichmentUpdate(dupMatch.matchedDoc, normalized, startTimeIso);
              if (enrich) {
                duplicateUpdates.push({ docId: dupMatch.matchedDoc.id, updates: enrich });
              }
            }
            continue;
          }

          allOlderThanCursorAndSeen = false;

          const validation = validateJobfoundCandidate(normalized, startMs);
          if (!validation.valid) {
            stats.invalidRejected++;
            if (stats.rejectedSamples.length < 25) {
              stats.rejectedSamples.push({
                title: normalized.title || "(missing title)",
                company: normalized.company || "(missing company)",
                reason: validation.reason,
              });
            }
            continue;
          }

          stats.successfullyProcessed++;
          stats.newlyDiscovered++;
          indexCandidateInMemory(normalized, dedupIndex);

          const shouldAutoPublish = Boolean(config.autoPublishVerified) && !validation.uncertain;
          if (shouldAutoPublish) {
            newPublishRecords.push({
              ...normalized,
              createdAt: Date.now(),
              jobStatus: "active",
              status: "active",
              publishedVia: "jobfound_verified_auto",
            });
            stats.published++;
          } else {
            newStagingRecords.push({
              ...normalized,
              jobStatus: "pending_approval",
              status: "pending_approval",
            });
            stats.pendingApproval++;
          }
        } catch {
          stats.failedRecords++;
        }
      }

      if (!payload.hasMore || (incrementalCutoffMs > 0 && allOlderThanCursorAndSeen)) {
        break;
      }
    }

    // Batch write staging_jobs, auto-published jobs, and safe duplicate enrichments
    const writeOps = [];
    for (const stg of newStagingRecords) {
      writeOps.push({ ref: db.collection("staging_jobs").doc(stg.externalId), data: stg, merge: true });
    }
    for (const pub of newPublishRecords) {
      writeOps.push({ ref: db.collection("jobs").doc(pub.externalId), data: pub, merge: true });
    }
    for (const upd of duplicateUpdates.slice(0, 100)) {
      writeOps.push({ ref: db.collection("jobs").doc(upd.docId), data: upd.updates, merge: true });
    }

    for (let i = 0; i < writeOps.length; i += 400) {
      const batch = db.batch();
      const slice = writeOps.slice(i, i + 400);
      slice.forEach((op) => batch.set(op.ref, op.data, { merge: op.merge }));
      await batch.commit();
    }

    stats.endTime = new Date().toISOString();
    stats.durationMs = Date.now() - startMs;

    await Promise.all([
      sourceRef.set(
        {
          ...config,
          lastSuccessfulFetchAt: stats.endTime,
          lastStatus: "active",
          lastError: null,
          lastFetchedCount: stats.totalFetched,
          lastNewCount: stats.newlyDiscovered,
          lastDuplicatesSkipped: stats.duplicatesSkipped,
          lastInvalidRejected: stats.invalidRejected,
          lastPendingCount: stats.pendingApproval,
          lastPublishedCount: stats.published,
          lastPostedAtCursor: newestPostedIso || config.lastPostedAtCursor || null,
          runningRunId: null,
          lockExpiresAt: 0,
          updatedAt: adminModule ? adminModule.firestore.FieldValue.serverTimestamp() : stats.endTime,
        },
        { merge: true }
      ),
      db.collection("job_fetch_logs").doc(executionId).set(stats),
    ]);

    return { skipped: false, ...stats };
  } catch (err) {
    stats.endTime = new Date().toISOString();
    stats.durationMs = Date.now() - startMs;
    stats.status = "error";
    stats.errorDetails = err?.message || "Unknown Jobfound fetch error";

    await Promise.all([
      sourceRef.set(
        {
          lastStatus: "error",
          lastError: stats.errorDetails,
          runningRunId: null,
          lockExpiresAt: 0,
        },
        { merge: true }
      ),
      db.collection("job_fetch_logs").doc(executionId).set(stats),
    ]).catch(() => {});

    return { skipped: false, ...stats };
  }
}

/**
 * Verifies imported Jobfound URLs safely without treating transient errors as expired.
 */
async function verifyImportedJobfoundUrls({
  db,
  fetchImpl = globalThis.fetch,
  maxChecks = 20,
} = {}) {
  const snap = await db
    .collection("jobs")
    .where("sourceId", "==", "jobfound")
    .limit(Math.min(50, maxChecks))
    .get();

  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const summary = { checked: 0, active: 0, expired: 0, temporaryErrors: 0 };
  const batch = db.batch();
  let hasBatchWrites = false;

  for (const docSnap of snap.docs) {
    const job = docSnap.data();
    summary.checked++;

    const expiresMs = job.expiresAt ? new Date(job.expiresAt).getTime() : NaN;
    if (!isNaN(expiresMs) && expiresMs < nowMs) {
      batch.set(docSnap.ref, { status: "expired", jobStatus: "expired", isExpired: true, lastVerifiedAt: nowIso }, { merge: true });
      hasBatchWrites = true;
      summary.expired++;
      continue;
    }

    const applyUrl = job.url || job.applyUrl;
    if (!isValidApplyUrl(applyUrl)) {
      batch.set(docSnap.ref, { status: "expired", jobStatus: "stale_review", lastVerifiedAt: nowIso }, { merge: true });
      hasBatchWrites = true;
      summary.expired++;
      continue;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetchImpl(applyUrl, {
        method: "HEAD",
        redirect: "follow",
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 404 || res.status === 410) {
        batch.set(docSnap.ref, { status: "expired", jobStatus: "stale_review", isExpired: true, lastVerifiedAt: nowIso, lastHttpStatus: res.status }, { merge: true });
        hasBatchWrites = true;
        summary.expired++;
      } else {
        batch.set(docSnap.ref, { lastVerifiedAt: nowIso, lastHttpStatus: res.status }, { merge: true });
        hasBatchWrites = true;
        summary.active++;
      }
    } catch (err) {
      clearTimeout(timer);
      // Do NOT mark job expired on transient timeout/network error
      batch.set(docSnap.ref, { lastVerificationAttemptAt: nowIso, lastVerificationError: err?.message || "network_error" }, { merge: true });
      hasBatchWrites = true;
      summary.temporaryErrors++;
    }
  }

  if (hasBatchWrites) {
    await batch.commit();
  }
  return summary;
}

module.exports = {
  JOBFOUND_API_URL,
  DEFAULT_CONFIG,
  sanitizePlainText,
  isValidApplyUrl,
  canonicalizeApplyUrl,
  isIntermediaryApplyHost,
  isTechRelevantJob,
  classifyRegion,
  mapJobfoundExperience,
  mapJobfoundEmploymentType,
  normalizeJobfoundRecord,
  validateJobfoundCandidate,
  buildDeduplicationIndex,
  findDuplicateMatch,
  buildDuplicateEnrichmentUpdate,
  fetchJobfoundPage,
  testJobfoundConnection,
  runJobfoundFetch,
  verifyImportedJobfoundUrls,
};
