import { extractSkillsFromText } from "./jobFetchEngine.js";
import { sanitizeJobUrl } from "./jobClassification.js";

export const AUTO_APPLY_STATUSES = [
  "queued",
  "filling",
  "needs_review",
  "blocked_captcha",
  "blocked_login",
  "submitted",
  "skipped",
  "failed",
];

/**
 * Detects the ATS platform from an employer application URL.
 */
export function detectAtsType(rawUrl = "") {
  const s = String(rawUrl || "").toLowerCase();
  if (s.includes("greenhouse.io")) return "greenhouse";
  if (s.includes("lever.co")) return "lever";
  if (s.includes("ashbyhq.com")) return "ashby";
  if (s.includes("myworkdayjobs.com") || s.includes("workday")) return "workday";
  if (s.includes("bamboohr.com")) return "bamboohr";
  if (s.includes("clearcompany.com")) return "clearcompany";
  return "generic";
}

/**
 * Creates a deterministic Firestore document ID from a normalized apply URL.
 */
export function normalizeApplyQueueKey(rawUrl = "", fallbackId = "") {
  const clean = sanitizeJobUrl(String(rawUrl || "").trim());
  const base = clean && clean !== "#" ? clean : String(fallbackId || Date.now());
  return `aa_${base
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/#.*$/, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 90)}`;
}

/**
 * Extracts structured auto-apply contact & career fields directly from resume text.
 * Never fabricates missing details — leaves fields empty when not present in the resume.
 */
export function extractAutoApplyProfileFromResume(resumeText = "", fallbackUser = null) {
  const text = String(resumeText || "").replace(/\r\n/g, "\n");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Email
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].toLowerCase() : String(fallbackUser?.email || "").toLowerCase();

  // Phone (supports +91 / international / 10-digit formats)
  const phoneMatch = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/);
  const phoneRaw = phoneMatch ? phoneMatch[0].replace(/\s+/g, " ").trim() : "";
  const phoneDigits = phoneRaw.replace(/\D/g, "");
  const phone = phoneDigits.length >= 10 && phoneDigits.length <= 15 ? phoneRaw : "";

  // LinkedIn
  const linkedinMatch = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_%-]+\/?/i);
  const linkedinUrl = linkedinMatch
    ? linkedinMatch[0].startsWith("http")
      ? linkedinMatch[0]
      : `https://${linkedinMatch[0]}`
    : "";

  // GitHub
  const githubMatch = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+\/?/i);
  const githubUrl = githubMatch
    ? githubMatch[0].startsWith("http")
      ? githubMatch[0]
      : `https://${githubMatch[0]}`
    : "";

  // Portfolio (first non-linkedin, non-github, non-email URL)
  const urlMatches = text.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s),;]*)?/gi) || [];
  const portfolioUrl =
    urlMatches.find((u) => !/linkedin\.com|github\.com|mailto:|fonts\.|w3\.org/i.test(u)) || "";

  // Full name heuristic: first clean header line with 2–4 alphabetic words
  let fullName = "";
  for (const line of lines.slice(0, 5)) {
    const candidate = line.replace(/[|•·]/g, " ").trim();
    if (
      candidate.length >= 3 &&
      candidate.length <= 45 &&
      /^[A-Za-z]+(?:\s+[A-Za-z.'-]+){1,3}$/.test(candidate) &&
      !/@|http|resume|curriculum|summary|engineer|developer/i.test(candidate)
    ) {
      fullName = candidate;
      break;
    }
  }
  if (!fullName && fallbackUser?.displayName) {
    fullName = String(fallbackUser.displayName).trim();
  }

  // Experience years heuristic (explicit phrasing only)
  const expMatch = text.match(/\b(\d{1,2}(?:\.\d)?)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience\b/i);
  const experienceYears = expMatch ? expMatch[1] : "";

  // Location hint (Indian or global tech hub mentions in top 12 lines)
  const headerBlock = lines.slice(0, 12).join(" ");
  const locMatch = headerBlock.match(
    /\b(Bengaluru|Bangalore|Hyderabad|Pune|Mumbai|Delhi|Noida|Gurugram|Gurgaon|Chennai|Kolkata|India|Remote|San Francisco|New York|Seattle|Austin|London|Toronto|Berlin)\b/i
  );
  const location = locMatch ? locMatch[1] : "";

  // Skills extraction via existing engine
  const skills = extractSkillsFromText(text).slice(0, 25);

  return {
    fullName,
    email,
    phone,
    location,
    linkedinUrl,
    githubUrl,
    portfolioUrl,
    experienceYears,
    skills,
  };
}

/**
 * Generates a concise, factual intro/cover packet from the extracted profile and target job.
 */
export function buildApplicationPacket({ profile = {}, job = {} } = {}) {
  const name = profile.fullName || "Candidate";
  const role = job.title || "Software Engineer";
  const company = job.company || "your team";
  const skillsList = Array.isArray(profile.skills) && profile.skills.length > 0
    ? profile.skills.slice(0, 6).join(", ")
    : "";

  const lines = [
    `Hello ${company} Hiring Team,`,
    "",
    `I am applying for the ${role} position.${profile.experienceYears ? ` I bring ${profile.experienceYears}+ years of software engineering experience.` : ""}`,
    skillsList ? `My core technical skills include ${skillsList}.` : "",
    profile.linkedinUrl ? `LinkedIn: ${profile.linkedinUrl}` : "",
    profile.githubUrl ? `GitHub: ${profile.githubUrl}` : "",
    profile.portfolioUrl ? `Portfolio: ${profile.portfolioUrl}` : "",
    profile.phone ? `Phone: ${profile.phone}` : "",
    profile.email ? `Email: ${profile.email}` : "",
    "",
    `Best regards,`,
    name,
  ];

  return lines.filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== "")).join("\n").trim();
}
