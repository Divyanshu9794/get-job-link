import { isValidDirectApplyUrl, sanitizeJobUrl } from "./jobClassification.js";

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

const INTERMEDIARY_JOB_HOSTS = [
  "linkedin.com", "indeed.com", "naukri.com", "glassdoor.com",
  "glassdoor.co.in", "foundit.in", "shine.com", "timesjobs.com",
  "ziprecruiter.com", "jobfound.org",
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

export function sanitizePlainText(raw) {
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

export function normalizeJobfoundPayload(rawPayload, nowIso = new Date().toISOString()) {
  let items;
  if (Array.isArray(rawPayload)) {
    items = rawPayload;
  } else if (rawPayload && Array.isArray(rawPayload.jobs)) {
    items = rawPayload.jobs;
  } else {
    throw new Error("Expected JSON object with a 'jobs' array from https://jobfound.org/api/jobs.");
  }

  const nowMs = Date.now();
  const validCandidates = [];
  const rejectedSamples = [];

  for (const raw of items) {
    if (!raw || typeof raw !== "object") {
      rejectedSamples.push({ title: "(invalid)", company: "(invalid)", reason: "malformed_record" });
      continue;
    }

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
    const combinedLoc = `${rawLocation} ${country}`.toLowerCase();
    const category = isRemote
      ? "remote"
      : WORLD_HINTS.some((kw) => combinedLoc.includes(kw))
      ? "world"
      : INDIAN_HINTS.some((kw) => combinedLoc.includes(kw))
      ? "india"
      : "world";

    const description = sanitizePlainText(raw.description);
    const rawApplyUrl = typeof raw.applyUrl === "string" ? raw.applyUrl.trim() : "";
    const applyUrl = isValidDirectApplyUrl(rawApplyUrl) ? sanitizeJobUrl(rawApplyUrl) : rawApplyUrl;
    const originalSourceUrl = slug ? `https://jobfound.org/job/${slug}` : "https://jobfound.org";

    const skillsArray = Array.isArray(raw.skills)
      ? raw.skills.map(sanitizePlainText).filter(Boolean)
      : typeof raw.skills === "string"
      ? raw.skills.split(",").map(sanitizePlainText).filter(Boolean)
      : [];

    const postedAtRaw = raw.postedAt ? String(raw.postedAt).trim() : "";
    const parsedPostedMs = postedAtRaw ? new Date(postedAtRaw).getTime() : NaN;
    const validPostedIso = !isNaN(parsedPostedMs) ? new Date(parsedPostedMs).toISOString() : null;

    const expiresAtRaw = raw.expiresAt ? String(raw.expiresAt).trim() : "";
    const parsedExpiryMs = expiresAtRaw ? new Date(expiresAtRaw).getTime() : NaN;
    const validExpiresIso = !isNaN(parsedExpiryMs) ? new Date(parsedExpiryMs).toISOString() : null;

    const rawExp = String(raw.experience || "").trim();
    const expLower = rawExp.toLowerCase();
    const isSenior = SENIOR_TITLE_REGEX.test(title);
    let experience = rawExp;
    if (expLower.includes("intern")) experience = "Internship";
    else if (!isSenior && (expLower === "0" || expLower === "0-1" || expLower.includes("fresher") || expLower.includes("entry"))) {
      experience = "Fresher (0 - 1 Years)";
    } else if (expLower === "1-2" || expLower === "1-3") experience = "1 - 3 Years";
    else if (expLower === "2-4" || expLower === "2-5") experience = "2 - 4 Years";
    else if (isSenior || expLower.includes("5+")) experience = "More than 4 years";

    const domain = sanitizePlainText(raw.domain) || "Engineering";

    if (raw.isBlurred) {
      rejectedSamples.push({ title: title || "(missing)", company: company || "(missing)", reason: "blurred_listing" });
      continue;
    }
    if (!sourceJobId || !title || !company || description.length < 25) {
      rejectedSamples.push({ title: title || "(missing)", company: company || "(missing)", reason: "incomplete_fields" });
      continue;
    }
    if (!isValidDirectApplyUrl(applyUrl)) {
      rejectedSamples.push({ title, company, reason: "invalid_apply_url" });
      continue;
    }
    if (validExpiresIso && parsedExpiryMs < nowMs) {
      rejectedSamples.push({ title, company, reason: "expired_job" });
      continue;
    }
    const tLower = title.toLowerCase();
    const dLower = domain.toLowerCase();
    if (
      NON_TECH_KEYWORDS.some((kw) => tLower.includes(kw)) ||
      (!TECH_ROLE_KEYWORDS.some((kw) => tLower.includes(kw) || dLower.includes(kw)) &&
        !/\b(api|microservices|sql|react|python|java|docker|kubernetes|cloud|software engineering)\b/i.test(description))
    ) {
      rejectedSamples.push({ title, company, reason: "non_technology_role" });
      continue;
    }

    let uncertain;
    try {
      const host = new URL(applyUrl).hostname.toLowerCase();
      uncertain = INTERMEDIARY_JOB_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) || !location;
    } catch {
      uncertain = true;
    }

    validCandidates.push({
      sourceId: "jobfound",
      sourceName: "Jobfound",
      sourceJobId,
      externalId: `jobfound_${sourceJobId}`,
      sourceAttribution: ["Jobfound"],
      originalSourceUrl,
      title,
      company,
      location,
      country,
      workplaceType,
      isRemote,
      category,
      jobType: sanitizePlainText(raw.jobType),
      employmentType: sanitizePlainText(raw.jobType),
      experience,
      experienceLevel: experience,
      salary: sanitizePlainText(raw.salary),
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
      date: validPostedIso ? validPostedIso.split("T")[0] : null,
      createdAt: !isNaN(parsedPostedMs) ? parsedPostedMs : Date.now(),
      expiresAt: validExpiresIso,
      validThrough: validExpiresIso,
      fetchedAt: nowIso,
      lastVerifiedAt: nowIso,
      status: "pending_approval",
      jobStatus: "pending_approval",
      uncertain,
    });
  }

  return {
    totalFetched: items.length,
    validCandidates,
    rejectedSamples,
  };
}
