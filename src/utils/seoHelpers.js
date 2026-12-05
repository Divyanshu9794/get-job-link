export const SITE_ORIGIN = "https://getjoblink.in";

/**
 * Normalizes any relative or absolute canonical URL to the primary https://getjoblink.in domain,
 * stripping query strings and hash fragments to prevent duplicate parameterized URLs.
 * @param {string} [canonicalUrl]
 * @param {string} [fallbackPathname]
 * @returns {string}
 */
export function normalizeCanonicalUrl(canonicalUrl, fallbackPathname = "/") {
  const raw = (canonicalUrl || fallbackPathname || "/").trim();

  if (!raw || raw === "/") {
    return `${SITE_ORIGIN}/`;
  }

  // Handle accidental double-origin strings or full URLs gracefully
  let pathOnly = raw;
  const repeatedOrigin = `${SITE_ORIGIN}${SITE_ORIGIN}`;
  if (pathOnly.startsWith(repeatedOrigin)) {
    pathOnly = pathOnly.slice(SITE_ORIGIN.length);
  }

  try {
    const parsed = /^https?:\/\//i.test(pathOnly)
      ? new URL(pathOnly)
      : new URL(pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`, SITE_ORIGIN);
    let cleanPath = parsed.pathname.replace(/\/{2,}/g, "/");
    if (cleanPath.length > 1 && cleanPath.endsWith("/")) {
      cleanPath = cleanPath.slice(0, -1);
    }
    return `${SITE_ORIGIN}${cleanPath || "/"}`;
  } catch {
    const safePath = raw.startsWith("/") ? raw.split(/[?#]/)[0] : `/${raw.split(/[?#]/)[0]}`;
    return `${SITE_ORIGIN}${safePath || "/"}`;
  }
}

/**
 * Builds a Schema.org BreadcrumbList JSON-LD object.
 * @param {Array<{ name: string, url: string }>} items
 */
export function buildBreadcrumbJsonLd(items = []) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((entry, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: entry.name,
      item: normalizeCanonicalUrl(entry.url),
    })),
  };
}

const COUNTRY_MATCHERS = [
  { code: "IN", name: "India", patterns: [/\bindia\b/i, /\bbengaluru\b/i, /\bbangalore\b/i, /\bhyderabad\b/i, /\bpune\b/i, /\bmumbai\b/i, /\bdelhi\b/i, /\bgurugram\b/i, /\bgurgaon\b/i, /\bnoida\b/i, /\bchennai\b/i, /\bkolkata\b/i, /\bahmedabad\b/i, /\bkochi\b/i, /\bkarnataka\b/i, /\bmaharashtra\b/i, /\btelangana\b/i, /\btamil nadu\b/i, /(?:^|[,(])\s*in\s*-/i, /,\s*ind?\b/i] },
  { code: "US", name: "United States", patterns: [/\bunited states\b/i, /\busa\b/i, /\bu\.s\.\b/i, /\bnew york\b/i, /\bsan francisco\b/i, /\bcalifornia\b/i, /\bseattle\b/i, /\baustin\b/i, /\bboston\b/i, /\bchicago\b/i, /,\s*(?:ca|ny|tx|wa|ma|il|ga|co|nc|va|fl)\b/i] },
  { code: "GB", name: "United Kingdom", patterns: [/\bunited kingdom\b/i, /\buk\b/i, /\blondon\b/i, /\bengland\b/i, /\bscotland\b/i, /\bmanchester\b/i] },
  { code: "CA", name: "Canada", patterns: [/\bcanada\b/i, /\btoronto\b/i, /\bvancouver\b/i, /\bmontreal\b/i, /\bottawa\b/i] },
  { code: "DE", name: "Germany", patterns: [/\bgermany\b/i, /\bdeutschland\b/i, /\bberlin\b/i, /\bmunich\b/i, /\bmünchen\b/i, /\bfrankfurt\b/i, /\bhamburg\b/i] },
  { code: "SG", name: "Singapore", patterns: [/\bsingapore\b/i] },
  { code: "AE", name: "United Arab Emirates", patterns: [/\buae\b/i, /\bdubai\b/i, /\babu dhabi\b/i] },
  { code: "AU", name: "Australia", patterns: [/\baustralia\b/i, /\bsydney\b/i, /\bmelbourne\b/i] },
  { code: "IE", name: "Ireland", patterns: [/\bireland\b/i, /\bdublin\b/i] },
  { code: "NL", name: "Netherlands", patterns: [/\bnetherlands\b/i, /\bamsterdam\b/i] },
  { code: "FR", name: "France", patterns: [/\bfrance\b/i, /\bparis\b/i] },
  { code: "JP", name: "Japan", patterns: [/\bjapan\b/i, /\btokyo\b/i] },
  { code: "CH", name: "Switzerland", patterns: [/\bswitzerland\b/i, /\bzurich\b/i] },
  { code: "SE", name: "Sweden", patterns: [/\bsweden\b/i, /\bstockholm\b/i] },
  { code: "PL", name: "Poland", patterns: [/\bpoland\b/i, /\bwarsaw\b/i, /\bkrakow\b/i] },
];

/**
 * Parses city and ISO country information from a raw job location string.
 */
export function parseJobLocationParts(rawLocation = "", isRemote = false, jobCategory = "") {
  const cleaned = String(rawLocation || "").replace(/\s+/g, " ").trim();
  const cat = String(jobCategory || "").toLowerCase();

  let countryCode = "";
  let countryName = "";

  for (const matcher of COUNTRY_MATCHERS) {
    if (matcher.patterns.some((rx) => rx.test(cleaned))) {
      countryCode = matcher.code;
      countryName = matcher.name;
      break;
    }
  }

  if (!countryCode && cat === "india") {
    countryCode = "IN";
    countryName = "India";
  }

  const primaryToken = cleaned
    .split(/[;|/]/)[0]
    .split(",")[0]
    .replace(/\bremote\b/gi, "")
    .replace(/[()]/g, "")
    .trim();

  return {
    addressLocality: primaryToken || (isRemote ? countryName || "Remote" : countryName || "India"),
    addressCountry: countryCode || (isRemote ? undefined : undefined),
    countryName,
  };
}

/**
 * Checks whether a job record is expired, closed, or past its validThrough timestamp.
 */
export function isJobExpired(job, nowMs = Date.now()) {
  if (!job) return true;
  if (job.isExpired === true) return true;

  const status = String(job.status || "").toLowerCase().trim();
  if (["expired", "closed", "inactive", "archived", "removed", "filled"].includes(status)) {
    return true;
  }

  const expiryRaw = job.validThrough || job.expiresAt || job.deadline;
  if (expiryRaw) {
    let expiryMs = null;
    if (typeof expiryRaw === "number") {
      expiryMs = expiryRaw;
    } else if (typeof expiryRaw === "object" && typeof expiryRaw.seconds === "number") {
      expiryMs = expiryRaw.seconds * 1000;
    } else {
      const parsed = new Date(expiryRaw).getTime();
      if (!isNaN(parsed)) expiryMs = parsed;
    }
    if (expiryMs && expiryMs < nowMs) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts a verified Schema.org MonetaryAmount from job salary ONLY when concrete numeric bounds exist.
 * Never invents compensation figures.
 */
export function extractStructuredSalary(rawSalary) {
  if (!rawSalary) return undefined;

  if (typeof rawSalary === "object") {
    const q = rawSalary.value || rawSalary;
    const min = Number(q.minValue ?? rawSalary.minValue ?? q.value ?? rawSalary.value);
    const max = Number(q.maxValue ?? rawSalary.maxValue);
    const currency = rawSalary.currency || "INR";
    const unitText = q.unitText || rawSalary.unitText || "YEAR";
    if (!isNaN(min) && min > 0) {
      return {
        "@type": "MonetaryAmount",
        currency,
        value: {
          "@type": "QuantitativeValue",
          ...(max && !isNaN(max) && max >= min ? { minValue: min, maxValue: max } : { value: min }),
          unitText,
        },
      };
    }
    return undefined;
  }

  const text = String(rawSalary).trim();
  if (!text || /competitive|not disclosed|n\/a|negotiable/i.test(text)) {
    return undefined;
  }
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      return extractStructuredSalary(JSON.parse(text));
    } catch {
      return undefined;
    }
  }

  // INR LPA (e.g. "12-18 LPA", "14 LPA", "₹8 - ₹14 LPA")
  const lpaRange = text.match(/(\d+(?:\.\d+)?)\s*(?:-|to|–)\s*(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?)/i);
  if (lpaRange) {
    const min = Math.round(parseFloat(lpaRange[1]) * 100000);
    const max = Math.round(parseFloat(lpaRange[2]) * 100000);
    if (min > 0 && max >= min) {
      return {
        "@type": "MonetaryAmount",
        currency: "INR",
        value: { "@type": "QuantitativeValue", minValue: min, maxValue: max, unitText: "YEAR" },
      };
    }
  }

  const singleLpa = text.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?)/i);
  if (singleLpa) {
    const val = Math.round(parseFloat(singleLpa[1]) * 100000);
    if (val > 0) {
      return {
        "@type": "MonetaryAmount",
        currency: "INR",
        value: { "@type": "QuantitativeValue", value: val, unitText: "YEAR" },
      };
    }
  }

  // USD annual ($120k - $160k / $120,000 - $160,000)
  const usdKRange = text.match(/\$\s*(\d{2,3})\s*k\s*(?:-|to|–)\s*\$?\s*(\d{2,3})\s*k/i);
  if (usdKRange) {
    const min = parseInt(usdKRange[1], 10) * 1000;
    const max = parseInt(usdKRange[2], 10) * 1000;
    if (min > 0 && max >= min) {
      return {
        "@type": "MonetaryAmount",
        currency: "USD",
        value: { "@type": "QuantitativeValue", minValue: min, maxValue: max, unitText: "YEAR" },
      };
    }
  }

  // USD hourly ($40 - $65 /hr)
  const usdHrRange = text.match(/\$\s*(\d{1,3})\s*(?:-|to|–)\s*\$?\s*(\d{1,3})\s*(?:\/|\s*per\s*)hr/i);
  if (usdHrRange) {
    const min = parseInt(usdHrRange[1], 10);
    const max = parseInt(usdHrRange[2], 10);
    if (min > 0 && max >= min) {
      return {
        "@type": "MonetaryAmount",
        currency: "USD",
        value: { "@type": "QuantitativeValue", minValue: min, maxValue: max, unitText: "HOUR" },
      };
    }
  }

  return undefined;
}

const SHARED_ATS_HOST_PATTERNS = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "myworkdayjobs.com",
  "smartrecruiters.com",
  "jobvite.com",
  "workable.com",
  "bamboohr.com",
  "icims.com",
  "getjoblink.in",
  "jobicy.com",
  "remotive.com",
  "arbeitnow.com",
];

/**
 * Extracts a safe employer domain URL if applyUrl sits directly on a company domain,
 * omitting shared multi-tenant ATS hosts so hiringOrganization.sameAs stays accurate.
 */
export function extractEmployerSameAs(applyUrl) {
  if (!applyUrl || typeof applyUrl !== "string" || applyUrl === "#") return undefined;
  try {
    const parsed = new URL(applyUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) return undefined;
    const host = parsed.hostname.toLowerCase();
    if (SHARED_ATS_HOST_PATTERNS.some((h) => host === h || host.endsWith(`.${h}`))) {
      return undefined;
    }
    return parsed.origin;
  } catch {
    return undefined;
  }
}

/**
 * Resolves ISO YYYY-MM-DD date string from job timestamps.
 * Returns null if no genuine date exists.
 */
export function resolveJobIsoDate(job) {
  if (!job) return null;
  const candidates = [job.date, job.createdAt, job.fetchedAt];
  for (const raw of candidates) {
    if (!raw) continue;
    if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      return raw.trim();
    }
    let ms = null;
    if (typeof raw === "number") {
      ms = raw;
    } else if (typeof raw === "object" && typeof raw.seconds === "number") {
      ms = raw.seconds * 1000;
    } else if (typeof raw === "string") {
      const parsed = new Date(raw).getTime();
      if (!isNaN(parsed)) ms = parsed;
    }
    if (ms && !isNaN(ms)) {
      return new Date(ms).toISOString().split("T")[0];
    }
  }
  return null;
}

/**
 * Maps internal jobType strings cleanly to Google JobPosting employmentType values.
 */
export function mapEmploymentType(rawType = "") {
  const t = String(rawType || "").toUpperCase().replace(/[-_]/g, " ").trim();
  if (t.includes("INTERN")) return "INTERN";
  if (t.includes("PART TIME") || t.includes("PARTTIME")) return "PART_TIME";
  if (t.includes("CONTRACT") || t.includes("FREELANCE")) return "CONTRACTOR";
  if (t.includes("TEMP")) return "TEMPORARY";
  return "FULL_TIME";
}

/**
 * Builds a Google Search Rich Results compliant JobPosting JSON-LD object.
 * Returns null for invalid or expired jobs so stale schema is never emitted.
 */
export function buildJobPostingJsonLd(job, { isRemote = false, description = "", applyUrl = "" } = {}) {
  if (!job || isJobExpired(job)) return null;

  const datePosted = resolveJobIsoDate(job);
  if (!datePosted) return null;

  const cleanDesc = String(description || job.jd || job.description || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanDesc || cleanDesc.length < 30) return null;

  let validThrough;
  const rawExpiry = job.validThrough || job.expiresAt;
  if (rawExpiry) {
    const ms = typeof rawExpiry === "number" ? rawExpiry : rawExpiry?.seconds ? rawExpiry.seconds * 1000 : new Date(rawExpiry).getTime();
    if (!isNaN(ms)) {
      validThrough = new Date(ms).toISOString().split("T")[0];
    }
  } else {
    const postedMs = new Date(datePosted).getTime();
    if (!isNaN(postedMs)) {
      validThrough = new Date(postedMs + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    }
  }

  const locParts = parseJobLocationParts(job.location, isRemote, job.category);
  const employerSameAs = extractEmployerSameAs(applyUrl || job.url || job.applyUrl);
  const baseSalary = extractStructuredSalary(job.salary);
  const canonicalJobUrl = job.id ? `${SITE_ORIGIN}/job/${job.id}` : undefined;

  const addressObj = {
    "@type": "PostalAddress",
    addressLocality: locParts.addressLocality,
    ...(locParts.addressCountry ? { addressCountry: locParts.addressCountry } : {}),
  };

  let applicantLocationRequirements;
  if (isRemote) {
    if (locParts.countryName && locParts.countryName !== "Remote") {
      applicantLocationRequirements = { "@type": "Country", name: locParts.countryName };
    } else if (String(job.category || "").toLowerCase() === "india") {
      applicantLocationRequirements = { "@type": "Country", name: "India" };
    } else {
      applicantLocationRequirements = { "@type": "Country", name: "Worldwide" };
    }
  }

  const schema = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title || "Software Engineering Role",
    description: cleanDesc,
    identifier: {
      "@type": "PropertyValue",
      name: job.company || "GetJobLink Employer",
      value: String(job.id || `${job.company || "employer"}-${job.title || "role"}`),
    },
    datePosted,
    ...(validThrough ? { validThrough } : {}),
    employmentType: mapEmploymentType(job.jobType),
    hiringOrganization: {
      "@type": "Organization",
      name: job.company || "Direct Employer",
      ...(employerSameAs ? { sameAs: employerSameAs } : {}),
    },
    ...(!isRemote || locParts.addressCountry
      ? {
          jobLocation: {
            "@type": "Place",
            address: addressObj,
          },
        }
      : {}),
    ...(isRemote ? { jobLocationType: "TELECOMMUTE" } : {}),
    ...(applicantLocationRequirements ? { applicantLocationRequirements } : {}),
    ...(baseSalary ? { baseSalary } : {}),
    ...(canonicalJobUrl ? { url: canonicalJobUrl } : {}),
    directApply: true,
  };

  return schema;
}
