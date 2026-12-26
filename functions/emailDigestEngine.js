const crypto = require("crypto");
const { isValidEmail, normalizeEmail, sanitizeSubscriberId, sendBrevoEmail, getBrevoAccountQuota } = require("./brevoEmailService");

const SITE_ORIGIN = "https://getjoblink.in";
const MAX_BREVO_FREE_DAILY_LIMIT = 280; // Safe ceiling under Brevo's 300/day free plan limit

function escapeHtml(str = "") {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const UNSUBSCRIBE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function maskEmail(email = "") {
  const clean = normalizeEmail(email);
  const parts = clean.split("@");
  if (parts.length !== 2) return "***";
  const [local, domain] = parts;
  const visible = local.length <= 2 ? local[0] || "*" : `${local[0]}***${local[local.length - 1]}`;
  return `${visible}@${domain}`;
}

function getUnsubscribeSecret(secret) {
  return secret || process.env.EMAIL_UNSUBSCRIBE_SECRET || "get-job-link-default-unsub-key";
}

/**
 * Generates an HMAC-SHA256 unsubscribe token (optionally bound to exp + jti nonce).
 */
function createUnsubscribeToken(email, secret, opts = {}) {
  const clean = normalizeEmail(email);
  if (!clean) return "";
  const key = String(getUnsubscribeSecret(secret));
  const hasMeta = opts && (opts.exp !== undefined || opts.jti !== undefined);
  const payload = hasMeta
    ? `${clean}|${opts.exp || ""}|${opts.jti || ""}`
    : clean;
  return crypto.createHmac("sha256", key).update(payload).digest("hex");
}

/**
 * Verifies an HMAC-SHA256 unsubscribe token in constant time (with optional expiration check).
 */
function verifyUnsubscribeToken(email, token, secret, opts = {}) {
  const clean = normalizeEmail(email);
  if (!clean || !token || typeof token !== "string") return false;
  const nowMs = typeof opts?.nowMs === "number" ? opts.nowMs : Date.now();
  if (opts?.exp !== undefined && opts?.exp !== null && opts?.exp !== "") {
    const expNum = Number(opts.exp);
    if (!Number.isFinite(expNum) || expNum < nowMs) return false;
  }
  const expected = createUnsubscribeToken(clean, secret, opts);
  if (expected.length !== token.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(token, "utf8"));
  } catch {
    return false;
  }
}

function getJobTimestampMs(job) {
  if (!job) return 0;
  const t = job.createdAt || job.postedAt || job.date;
  if (!t) return 0;
  if (typeof t === "object" && typeof t.seconds === "number") return t.seconds * 1000;
  if (typeof t === "number") return t;
  const parsed = new Date(t).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Ensures only active, approved, and non-expired jobs with valid external apply links enter email digests.
 */
function isJobEligibleForEmail(job, nowMs = Date.now()) {
  if (!job || typeof job !== "object" || !job.id) return false;
  const status = String(job.status || job.jobStatus || "active").toLowerCase();
  if (
    ["expired", "closed", "pending_approval", "rejected", "stale_review", "draft"].includes(status) ||
    job.isExpired === true
  ) {
    return false;
  }
  if (job.expiresAt || job.validThrough) {
    const expMs = new Date(job.expiresAt || job.validThrough).getTime();
    if (!Number.isNaN(expMs) && expMs < nowMs) {
      return false;
    }
  }
  const url = String(job.url || job.applyUrl || job.applicationUrl || "").trim();
  if (!/^https?:\/\//i.test(url)) return false;
  return Boolean(job.title && job.company);
}

function normalizeStringList(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item || "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

const GENERAL_SOFTWARE_TOKENS = [
  "software",
  "engineer",
  "developer",
  "sde",
  "swe",
  "backend",
  "frontend",
  "full stack",
  "fullstack",
  "devops",
  "qa",
  "test",
  "android",
  "ios",
  "mobile",
  "cloud",
  "engineering",
];

const LOCATION_ALIASES = {
  india: ["india", "bengaluru", "bangalore", "hyderabad", "pune", "mumbai", "delhi", "ncr", "gurugram", "gurgaon", "noida", "chennai", "kolkata"],
  bengaluru: ["bengaluru", "bangalore"],
  bangalore: ["bengaluru", "bangalore"],
  "delhi ncr": ["delhi", "ncr", "gurugram", "gurgaon", "noida", "faridabad", "ghaziabad"],
  delhi: ["delhi", "ncr", "new delhi"],
};

function matchesSingleLocation(prefLocRaw, job) {
  const prefLoc = String(prefLocRaw || "").toLowerCase().trim();
  if (!prefLoc || prefLoc === "any" || prefLoc === "all") return true;

  const isRemote =
    job.isRemote === true ||
    /remote/i.test(String(job.location || "")) ||
    /remote/i.test(String(job.workplaceType || ""));
  if (prefLoc.includes("remote")) return isRemote;

  const jobLoc = `${job.location || ""} ${job.country || ""}`.toLowerCase();
  const aliases = LOCATION_ALIASES[prefLoc] || [prefLoc];
  return aliases.some((alias) => jobLoc.includes(alias));
}

function matchesSingleRole(prefRoleRaw, haystack) {
  const prefRole = String(prefRoleRaw || "").toLowerCase().trim();
  if (!prefRole || prefRole.includes("all tech") || prefRole === "any" || prefRole === "all") {
    return true;
  }

  if (
    prefRole === "software engineer" ||
    prefRole === "software developer" ||
    prefRole === "sde" ||
    prefRole === "swe"
  ) {
    return GENERAL_SOFTWARE_TOKENS.some((tok) => haystack.includes(tok));
  }

  const normalized = prefRole
    .replace(/full[\s-]?stack/g, "fullstack")
    .replace(/front[\s-]?end/g, "frontend")
    .replace(/back[\s-]?end/g, "backend");
  const extraTokens = [];
  if (normalized.includes("fullstack")) extraTokens.push("full stack", "fullstack");
  if (normalized.includes("frontend")) extraTokens.push("front-end", "frontend", "react", "ui");
  if (normalized.includes("backend")) extraTokens.push("back-end", "backend", "api", "server");
  if (normalized.includes("devops")) extraTokens.push("devops", "sre", "platform", "kubernetes", "aws");
  if (normalized.includes("qa") || normalized.includes("test")) extraTokens.push("qa", "quality", "test", "automation", "sdet");

  const baseTokens = normalized
    .split(/[\s,/]+/)
    .filter((w) => w.length > 2 && w !== "engineer" && w !== "developer");
  const tokens = [...new Set([...baseTokens, ...extraTokens])];
  if (tokens.length === 0) return true;
  return tokens.some((tok) => haystack.includes(tok));
}

function normalizeExpBucket(raw = "") {
  const lower = String(raw || "").toLowerCase().trim();
  if (!lower || lower.includes("all")) return "";
  if (lower.includes("fresher") || lower === "0" || lower.includes("0 - 1") || lower.includes("0-1")) return "fresher";
  if (lower.includes("1 - 3") || lower.includes("1-3") || lower.includes("1-2")) return "1-3";
  if (lower.includes("2 - 4") || lower.includes("2-4") || lower.includes("3 - 5") || lower.includes("3-5")) return "3-5";
  if (lower.includes("4") || lower.includes("5") || lower.includes("senior")) return "5+";
  return lower;
}

/**
 * Checks whether a single job matches a subscriber profile or Smart Alert configuration.
 */
function matchesSubscriberPreferences(subscriber = {}, job = {}) {
  if (!isJobEligibleForEmail(job)) return false;

  const isRemote =
    job.isRemote === true ||
    /remote/i.test(String(job.location || "")) ||
    /remote/i.test(String(job.workplaceType || ""));

  if (subscriber.includeRemote === false && isRemote) {
    return false;
  }
  if (subscriber.isRemoteOnly === true && !isRemote) {
    return false;
  }

  const followedCompanies = normalizeStringList(subscriber.followedCompanies);
  if (followedCompanies.length > 0) {
    const jobCompanyLower = String(job.company || "").toLowerCase().trim();
    const companyMatched = followedCompanies.some((fc) => {
      const target = fc.toLowerCase().trim();
      return target && (jobCompanyLower === target || jobCompanyLower.includes(target));
    });
    if (!companyMatched) {
      return false;
    }
  }

  const prefCat = String(subscriber.categoryPreference || subscriber.category || "").toLowerCase().trim();
  if (prefCat && prefCat !== "all") {
    const jobCat = String(job.category || "").toLowerCase();
    if (prefCat === "remote" && !isRemote) return false;
    if (prefCat !== "remote" && jobCat && jobCat !== prefCat) return false;
  }

  const locations = [
    ...normalizeStringList(subscriber.locationPreference),
    ...normalizeStringList(subscriber.location),
    ...normalizeStringList(subscriber.preferredLocations),
  ].filter((loc) => {
    const lower = loc.toLowerCase();
    return lower && lower !== "any" && lower !== "all";
  });

  if (locations.length > 0 && !locations.some((loc) => matchesSingleLocation(loc, job))) {
    return false;
  }

  const roles = [
    ...normalizeStringList(subscriber.rolePreference),
    ...normalizeStringList(subscriber.role),
    ...normalizeStringList(subscriber.preferredRoles),
  ].filter((r) => {
    const lower = r.toLowerCase();
    return lower && !lower.includes("all tech") && lower !== "any" && lower !== "all";
  });

  const skills = normalizeStringList(subscriber.skills);
  const jobText = `${job.title || ""} ${job.domain || ""} ${job.category || ""} ${
    Array.isArray(job.requiredSkills) ? job.requiredSkills.join(" ") : job.skills || ""
  } ${job.description || ""}`.toLowerCase();
  const roleHaystack = `${job.title || ""} ${job.domain || ""} ${
    Array.isArray(job.requiredSkills) ? job.requiredSkills.join(" ") : job.skills || ""
  }`.toLowerCase();

  if (roles.length > 0 || skills.length > 0) {
    const roleMatched = roles.length > 0 && roles.some((r) => matchesSingleRole(r, roleHaystack));
    const skillMatched =
      skills.length > 0 && skills.some((skill) => jobText.includes(skill.toLowerCase()));
    if (!roleMatched && !skillMatched) {
      return false;
    }
  }

  const prefExp = normalizeExpBucket(subscriber.experienceLevel);
  if (prefExp) {
    const jobExp = normalizeExpBucket(job.experience || job.experienceLevel);
    if (jobExp && jobExp !== prefExp) {
      return false;
    }
  }

  return true;
}

function buildPreferenceSummary(profiles = []) {
  const parts = [];
  const seen = new Set();
  const pushUnique = (val) => {
    const trimmed = String(val || "").trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    parts.push(trimmed);
  };

  for (const profile of profiles) {
    if (!profile) continue;
    if (profile.alertTitle) {
      pushUnique(profile.alertTitle);
    }
    for (const r of [
      ...normalizeStringList(profile.rolePreference),
      ...normalizeStringList(profile.role),
      ...normalizeStringList(profile.preferredRoles),
    ]) {
      pushUnique(r);
    }
    for (const s of normalizeStringList(profile.skills).slice(0, 3)) {
      pushUnique(s);
    }
    for (const l of [
      ...normalizeStringList(profile.locationPreference),
      ...normalizeStringList(profile.location),
      ...normalizeStringList(profile.preferredLocations),
    ]) {
      pushUnique(l);
    }
    if (profile.experienceLevel && !/all/i.test(profile.experienceLevel)) {
      pushUnique(profile.experienceLevel);
    }
  }

  return parts.slice(0, 4).join(" \u2022 ");
}

/**
 * Selects matching, deduplicated jobs across one or more preference profiles within a lookback window.
 */
function selectJobsForSubscriber(subscriber = {}, allJobs = [], { hours = 24, maxJobs = 8, nowMs = Date.now() } = {}) {
  const profiles = Array.isArray(subscriber) ? subscriber : [subscriber];
  const cutoffMs = nowMs - hours * 60 * 60 * 1000;
  const eligible = allJobs
    .filter((job) => isJobEligibleForEmail(job, nowMs) && getJobTimestampMs(job) >= cutoffMs)
    .sort((a, b) => getJobTimestampMs(b) - getJobTimestampMs(a));

  const matched = eligible.filter((job) =>
    profiles.some((profile) => matchesSubscriberPreferences(profile, job))
  );
  const seenIds = new Set();
  const seenSignatures = new Set();
  const selected = [];

  for (const job of matched) {
    if (selected.length >= maxJobs) break;
    const id = String(job.id);
    const sig = `${String(job.company || "").toLowerCase().trim()}|${String(job.title || "").toLowerCase().trim()}`;
    if (seenIds.has(id) || seenSignatures.has(sig)) continue;
    seenIds.add(id);
    seenSignatures.add(sig);
    selected.push(job);
  }

  return selected;
}

function hasVerifiableConsent(subscriber = {}) {
  if (subscriber.consentVerified === false) return false;
  if (subscriber.consentVerified === true) return true;
  return Boolean(subscriber.source && (subscriber.createdAt || subscriber.consentTimestamp));
}

/**
 * Evaluates whether a subscriber record is safe and consented to receive automated email.
 */
function canReceiveDigestEmail(subscriber = {}, suppressedEmails = new Set()) {
  const email = normalizeEmail(subscriber.email);
  if (!isValidEmail(email)) return { allowed: false, reason: "invalid_email" };
  if (suppressedEmails.has(email)) return { allowed: false, reason: "suppressed" };
  if (subscriber.active === false || subscriber.unsubscribedAt) return { allowed: false, reason: "unsubscribed" };
  if (subscriber.suppressed === true || subscriber.complained === true || subscriber.bounceType === "hard") {
    return { allowed: false, reason: "bounced_or_complained" };
  }
  if (!hasVerifiableConsent(subscriber)) return { allowed: false, reason: "missing_consent" };
  return { allowed: true };
}

function buildPeriodKey(campaignType = "daily", date = new Date()) {
  const isoDay = date.toISOString().split("T")[0];
  if (campaignType === "weekly") {
    const startOfYear = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const days = Math.floor((date.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const weekNum = Math.ceil((days + startOfYear.getUTCDay() + 1) / 7);
    return `${date.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
  }
  return isoDay;
}

function buildIdempotencyKey(email, campaignType = "daily", periodKey = buildPeriodKey(campaignType)) {
  return `${campaignType}_${periodKey}_${sanitizeSubscriberId(email)}`;
}

/**
 * Renders a mobile-responsive GetJobLink job digest email with UTM tracking,
 * personalized greeting, job-detail CTA, preferences link, and 1-click unsubscribe.
 */
function renderJobDigestEmail({
  campaignType = "daily",
  jobs = [],
  subscriberEmail = "",
  recipientName = "",
  unsubscribeToken,
  unsubscribeExp,
  unsubscribeJti,
  unsubscribeSecret,
  preferenceSummary = "",
} = {}) {
  const isDaily = campaignType === "daily";
  const isInstant = campaignType === "instant";
  const utmCampaign = isInstant
    ? "instant_job_alert"
    : isDaily
    ? "daily_job_digest"
    : "weekly_job_digest";

  const exp = unsubscribeExp || Date.now() + UNSUBSCRIBE_TOKEN_TTL_MS;
  const jti = unsubscribeJti || crypto.randomBytes(12).toString("hex");
  const token =
    unsubscribeToken ||
    createUnsubscribeToken(subscriberEmail, unsubscribeSecret, { exp, jti });

  const withEmailUtm = (pathStr) =>
    `${SITE_ORIGIN}${pathStr}${pathStr.includes("?") ? "&" : "?"}utm_source=email&utm_medium=email&utm_campaign=${utmCampaign}`;

  const unsubscribeUrl = `${SITE_ORIGIN}/unsubscribe?email=${encodeURIComponent(normalizeEmail(subscriberEmail))}&token=${encodeURIComponent(token)}&exp=${encodeURIComponent(String(exp))}&jti=${encodeURIComponent(jti)}`;
  const managePrefsUrl = withEmailUtm("/profile?tab=notifications");
  const dateStr = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const subject = isInstant
    ? `[GetJobLink] New Match: ${jobs[0]?.title || "Tech Role"} at ${jobs[0]?.company || "Top Employer"}`
    : isDaily
    ? `[GetJobLink] ${jobs.length} Verified Tech Jobs Today (${dateStr})`
    : `[GetJobLink] Weekly Tech Jobs Digest (${jobs.length} Verified Roles)`;

  const greetingName = recipientName ? ` ${recipientName.trim()}` : "";
  const greeting = `Hi${greetingName},`;

  const introText = isInstant
    ? "A new verified opening matching your GetJobLink job alert just went live:"
    : isDaily
    ? "Here are today's freshly verified technology openings with 100% direct company ATS links:"
    : "Here is your weekly digest of top verified engineering openings on GetJobLink:";

  const textLines = [greeting, "", introText];
  if (preferenceSummary) {
    textLines.push(`Matched for your subscription: ${preferenceSummary}`);
  }
  textLines.push("");
  jobs.forEach((job, idx) => {
    const detailUrl = withEmailUtm(`/job/${job.id}`);
    textLines.push(`${idx + 1}. ${job.title} at ${job.company}`);
    textLines.push(`   Location: ${job.location || "India"} | Experience: ${job.experience || "Not specified"}`);
    textLines.push(`   View & Apply Direct: ${detailUrl}`);
    textLines.push("");
  });
  textLines.push("---");
  textLines.push(`Manage Preferences: ${managePrefsUrl}`);
  textLines.push(`Unsubscribe with 1 click: ${unsubscribeUrl}`);

  const cardsHtml = jobs
    .map((job) => {
      const detailUrl = withEmailUtm(`/job/${job.id}`);
      const title = escapeHtml(job.title || "Software Engineer");
      const company = escapeHtml(job.company || "Company");
      const location = escapeHtml(job.location || (job.isRemote ? "Remote" : "India"));
      const exp = escapeHtml(job.experience || "Experience Not Specified");
      return `
        <tr>
          <td style="padding:0 0 12px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
              <tr>
                <td style="padding:16px;">
                  <div style="font-size:15px;font-weight:700;line-height:1.35;margin:0 0 4px 0;">
                    <a href="${detailUrl}" style="color:#0f172a;text-decoration:none;">${title}</a>
                  </div>
                  <div style="font-size:13px;color:#475569;margin:0 0 12px 0;">
                    <strong style="color:#1e293b;">${company}</strong> &bull; ${location} &bull; ${exp}
                  </div>
                  <a href="${detailUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;font-size:12px;font-weight:700;padding:8px 14px;border-radius:8px;text-decoration:none;">
                    View &amp; Apply Direct &rarr;
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>`;
    })
    .join("");

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:16px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0f172a;padding:20px 24px;color:#ffffff;">
        <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">GetJobLink</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:4px;">100% Direct Company ATS Links &bull; Zero Recruiter Spam</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:#0f172a;">${escapeHtml(greeting)}</p>
        <p style="margin:0 0 ${preferenceSummary ? "10px" : "18px"} 0;font-size:13px;line-height:1.55;color:#475569;">${escapeHtml(introText)}</p>
        ${
          preferenceSummary
            ? `<p style="margin:0 0 18px 0;padding:8px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;font-size:12px;color:#1d4ed8;"><strong>Matched for your preferences:</strong> ${escapeHtml(preferenceSummary)}</p>`
            : ""
        }
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          ${cardsHtml}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;line-height:1.6;color:#64748b;text-align:center;">
        <div style="margin-bottom:6px;">
          <a href="${managePrefsUrl}" style="color:#2563eb;font-weight:600;text-decoration:none;">Manage Preferences</a>
          &nbsp;&bull;&nbsp;
          <a href="${unsubscribeUrl}" style="color:#64748b;font-weight:600;text-decoration:underline;">Unsubscribe with 1 click</a>
        </div>
        <div>GetJobLink &bull; Verified Daily Tech Jobs &bull; https://getjoblink.in</div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const headers = {
    "List-Unsubscribe": `<${unsubscribeUrl}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };

  return {
    subject,
    textContent: textLines.join("\n"),
    htmlContent,
    headers,
    utmCampaign,
    unsubscribeUrl,
    managePrefsUrl,
  };
}

/**
 * Runs a guarded, idempotent batch digest campaign for verified subscribers.
 * Respects `automationSettings.enabled === true`, daily send limits, Brevo quota, and suppression lists.
 */
async function runScheduledDigestCampaign({
  db,
  campaignType = "daily",
  apiKey = process.env.BREVO_API_KEY,
  senderEmail = process.env.BREVO_SENDER_EMAIL,
  unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET,
  fetchImpl = globalThis.fetch,
  batchSize = 20,
  dryRun = false,
  nowMs = Date.now(),
} = {}) {
  if (!db) throw new Error("Firestore instance is required.");

  const settingsSnap = await db.collection("email_settings").doc("automation").get();
  const settings = settingsSnap.exists ? settingsSnap.data() : {};
  if (!dryRun && settings.enabled !== true) {
    return {
      skipped: true,
      reason: "automation_disabled",
      campaignType,
      sent: 0,
    };
  }

  let effectiveCap = MAX_BREVO_FREE_DAILY_LIMIT;
  if (!dryRun) {
    const quota = await getBrevoAccountQuota({ apiKey, fetchImpl });
    if (!quota.ok) {
      return {
        skipped: true,
        reason: "quota_check_failed",
        error: quota.error,
        campaignType,
        sent: 0,
      };
    }

    const configuredLimit = Math.min(
      MAX_BREVO_FREE_DAILY_LIMIT,
      Math.max(1, Number(settings.dailyLimit) || MAX_BREVO_FREE_DAILY_LIMIT)
    );
    const providerLimit = typeof quota.creditsRemaining === "number" ? quota.creditsRemaining : configuredLimit;
    effectiveCap = Math.min(configuredLimit, providerLimit);

    if (effectiveCap <= 0) {
      return { skipped: true, reason: "daily_quota_exhausted", campaignType, sent: 0 };
    }
  }

  const todayKey = new Date(nowMs).toISOString().split("T")[0];
  const todayStatsSnap = await db.collection("email_daily_stats").doc(todayKey).get();
  const sentToday = todayStatsSnap.exists ? Number(todayStatsSnap.data()?.sentCount || 0) : 0;
  const remainingToday = Math.max(0, effectiveCap - sentToday);

  if (remainingToday <= 0) {
    return { skipped: true, reason: "daily_send_cap_reached", campaignType, sent: 0 };
  }

async function fetchDocsByIds(db, collectionName, ids = []) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0 || typeof db?.collection !== "function") return [];
  const col = db.collection(collectionName);
  const refs = uniqueIds.map((id) => col.doc(id));
  if (typeof db.getAll === "function") {
    const results = [];
    for (let i = 0; i < refs.length; i += 100) {
      const snaps = await db.getAll(...refs.slice(i, i + 100));
      results.push(...snaps);
    }
    return results;
  }
  return Promise.all(refs.map((ref) => ref.get().catch(() => ({ exists: false }))));
}

  const [activeSubsSnap, suppSnap, jobsSnap, alertsSnap] = await Promise.all([
    db.collection("newsletter_subscribers").where("active", "==", true).get(),
    db.collection("email_suppressions").get(),
    db.collection("jobs").orderBy("createdAt", "desc").limit(80).get(),
    typeof db.collectionGroup === "function" ? db.collectionGroup("alerts").get().catch(() => ({ docs: [] })) : Promise.resolve({ docs: [] }),
  ]);

  const suppressedEmails = new Set((suppSnap?.docs || []).map((d) => normalizeEmail(d.data()?.email || d.id)));
  const allJobs = (jobsSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() }));
  const periodKey = buildPeriodKey(campaignType, new Date(nowMs));
  const lookbackHours = campaignType === "weekly" ? 7 * 24 : 24;

  const subsByEmail = new Map();
  const neededUids = new Set();
  for (const sDoc of activeSubsSnap?.docs || []) {
    const sub = { id: sDoc.id, ...sDoc.data() };
    const email = normalizeEmail(sub.email || "");
    if (!email) continue;
    subsByEmail.set(email, sub);
    if (sub.uid && (sub.frequency || "weekly").toLowerCase() === campaignType) {
      neededUids.add(sub.uid);
    }
  }

  const matchingAlerts = [];
  for (const alertDoc of alertsSnap?.docs || []) {
    const alert = alertDoc.data() || {};
    if (alert.active === false || alert.paused === true) continue;
    if (String(alert.frequency || "Daily").toLowerCase() !== campaignType) continue;
    const uid = alertDoc.ref?.parent?.parent?.id;
    if (uid) neededUids.add(uid);
    matchingAlerts.push({ alert, uid });
  }

  // Targeted reads ONLY for users participating in this campaign (never full-collection scan)
  const userSnaps = await fetchDocsByIds(db, "users", Array.from(neededUids));
  const usersByUid = new Map();
  const usersByEmail = new Map();
  for (const uDoc of userSnaps) {
    if (!uDoc?.exists) continue;
    const uData = { uid: uDoc.id, ...uDoc.data() };
    usersByUid.set(uDoc.id, uData);
    const uEmail = normalizeEmail(uData.email || "");
    if (uEmail) usersByEmail.set(uEmail, uData);
  }

  // For alert-only recipients without an active subscriber doc, check if they explicitly unsubscribed
  const alertOnlySubIds = [];
  for (const { alert, uid } of matchingAlerts) {
    const userDoc = uid ? usersByUid.get(uid) : null;
    const email = normalizeEmail(alert.email || userDoc?.email || "");
    if (email && !subsByEmail.has(email)) {
      alertOnlySubIds.push(sanitizeSubscriberId(email));
    }
  }
  const unsubSnaps = await fetchDocsByIds(db, "newsletter_subscribers", alertOnlySubIds);
  const unsubscribedEmails = new Set();
  for (const sDoc of unsubSnaps) {
    if (sDoc?.exists && sDoc.data()?.active === false) {
      const e = normalizeEmail(sDoc.data()?.email || "");
      if (e) unsubscribedEmails.add(e);
    }
  }

  const recipientMap = new Map();

  for (const [email, sub] of subsByEmail.entries()) {
    if ((sub.frequency || "weekly").toLowerCase() !== campaignType) continue;
    const userDoc = (sub.uid && usersByUid.get(sub.uid)) || usersByEmail.get(email);
    if (userDoc) {
      if (userDoc.emailNotifications === false) continue;
      if (campaignType === "daily" && userDoc.dailyReminder === false) continue;
      if (campaignType === "weekly" && userDoc.weeklyReminder === false) continue;
    }
    if (!canReceiveDigestEmail(sub, suppressedEmails).allowed) continue;

    const uPrefs = userDoc?.preferences || {};
    const enrichedProfile = {
      ...sub,
      preferredRoles: sub.rolePreference ? undefined : uPrefs.preferredRoles,
      skills: sub.skills || uPrefs.skills,
      preferredLocations: sub.locationPreference ? undefined : uPrefs.preferredLocations,
      experienceLevel: sub.experienceLevel || uPrefs.experienceLevel,
      isRemoteOnly: sub.isRemoteOnly !== undefined ? sub.isRemoteOnly : uPrefs.workMode === "Remote",
    };

    recipientMap.set(email, {
      email,
      displayName: sub.displayName || sub.name || userDoc?.displayName || "",
      profiles: [enrichedProfile],
    });
  }

  for (const { alert, uid } of matchingAlerts) {
    const userDoc = uid ? usersByUid.get(uid) : null;
    if (userDoc) {
      if (userDoc.emailNotifications === false) continue;
      if (campaignType === "daily" && userDoc.dailyReminder === false) continue;
      if (campaignType === "weekly" && userDoc.weeklyReminder === false) continue;
    }

    const email = normalizeEmail(alert.email || userDoc?.email || "");
    if (!email || unsubscribedEmails.has(email)) continue;

    const existingSub = subsByEmail.get(email);
    const eligibilityRecord = existingSub || { email, active: true, consentVerified: true };
    if (!canReceiveDigestEmail(eligibilityRecord, suppressedEmails).allowed) continue;

    const existingEntry = recipientMap.get(email);
    const alertProfile = {
      ...alert,
      alertTitle: alert.title || "",
    };
    if (existingEntry) {
      if (
        existingEntry.profiles.length === 1 &&
        existingEntry.profiles[0].source === "user_login" &&
        !existingEntry.profiles[0].rolePreference &&
        !(existingEntry.profiles[0].preferredRoles || []).length &&
        !(existingEntry.profiles[0].skills || []).length
      ) {
        existingEntry.profiles = [alertProfile];
      } else {
        existingEntry.profiles.push(alertProfile);
      }
    } else {
      recipientMap.set(email, {
        email,
        displayName: alert.displayName || userDoc?.displayName || "",
        profiles: [alertProfile],
      });
    }
  }

  const targetSubscribers = Array.from(recipientMap.values());

  // Pre-fetch all idempotency logs in batched db.getAll calls (eliminates N+1 Firestore reads)
  const allIdempotencyKeys = targetSubscribers.map((sub) =>
    buildIdempotencyKey(sub.email, campaignType, periodKey)
  );
  const existingLogSnaps = await fetchDocsByIds(db, "email_delivery_logs", allIdempotencyKeys);
  const alreadySentKeys = new Set(
    existingLogSnaps.filter((s) => s?.exists).map((s) => s.id)
  );

  let sent = 0;
  let failed = 0;
  let duplicatesSkipped = 0;
  let noMatchesSkipped = 0;

  for (let i = 0; i < targetSubscribers.length && sent < remainingToday; i += batchSize) {
    const chunk = targetSubscribers.slice(i, i + batchSize);
    for (const sub of chunk) {
      if (sent >= remainingToday) break;

      const idempotencyKey = buildIdempotencyKey(sub.email, campaignType, periodKey);
      if (alreadySentKeys.has(idempotencyKey)) {
        duplicatesSkipped++;
        continue;
      }

      const matchedJobs = selectJobsForSubscriber(sub.profiles, allJobs, {
        hours: lookbackHours,
        maxJobs: campaignType === "weekly" ? 8 : 6,
        nowMs,
      });

      if (matchedJobs.length === 0) {
        noMatchesSkipped++;
        continue;
      }

      const preferenceSummary = buildPreferenceSummary(sub.profiles);
      const exp = nowMs + UNSUBSCRIBE_TOKEN_TTL_MS;
      const jti = crypto.randomBytes(12).toString("hex");
      const token = createUnsubscribeToken(sub.email, unsubscribeSecret, { exp, jti });
      const rendered = renderJobDigestEmail({
        campaignType,
        jobs: matchedJobs,
        subscriberEmail: sub.email,
        recipientName: sub.displayName || "",
        unsubscribeToken: token,
        unsubscribeExp: exp,
        unsubscribeJti: jti,
        unsubscribeSecret,
        preferenceSummary,
      });

      if (dryRun) {
        sent++;
        continue;
      }

      try {
        const res = await sendBrevoEmail({
          apiKey,
          senderEmail,
          toEmail: sub.email,
          toName: sub.displayName || "",
          subject: rendered.subject,
          htmlContent: rendered.htmlContent,
          textContent: rendered.textContent,
          headers: rendered.headers,
          tags: [campaignType, rendered.utmCampaign],
          fetchImpl,
        });

        await db.collection("email_delivery_logs").doc(idempotencyKey).set({
          idempotencyKey,
          campaignType,
          periodKey,
          email: normalizeEmail(sub.email),
          messageId: res.messageId || null,
          status: "accepted_by_provider",
          jobIds: matchedJobs.map((j) => j.id),
          preferenceSummary: preferenceSummary || "All verified tech jobs",
          createdAt: new Date(nowMs).toISOString(),
          monthKey: todayKey.slice(0, 7),
          dayKey: todayKey,
        });
        sent++;
      } catch (err) {
        failed++;
        await db.collection("email_delivery_logs").doc(`${idempotencyKey}_err_${Date.now()}`).set({
          idempotencyKey,
          campaignType,
          periodKey,
          email: normalizeEmail(sub.email),
          status: "failed",
          error: err?.message || "Send failed",
          createdAt: new Date(nowMs).toISOString(),
          monthKey: todayKey.slice(0, 7),
          dayKey: todayKey,
        });
      }
    }
  }

  if (dryRun) {
    return {
      skipped: false,
      dryRun: true,
      campaignType,
      periodKey,
      eligibleSubscribers: targetSubscribers.length,
      wouldSend: sent,
      duplicatesSkipped,
      noMatchesSkipped,
    };
  }

  const campaignId = `${campaignType}_${periodKey}_${Date.now()}`;
  await Promise.all([
    db.collection("email_daily_stats").doc(todayKey).set(
      {
        dayKey: todayKey,
        sentCount: sentToday + sent,
        updatedAt: new Date(nowMs).toISOString(),
      },
      { merge: true }
    ),
    db.collection("email_campaigns").doc(campaignId).set({
      campaignId,
      campaignType,
      periodKey,
      sent,
      failed,
      duplicatesSkipped,
      noMatchesSkipped,
      status: failed > 0 && sent === 0 ? "failed" : "completed",
      createdAt: new Date(nowMs).toISOString(),
    }),
  ]);

  return {
    skipped: false,
    campaignId,
    campaignType,
    sent,
    failed,
    duplicatesSkipped,
    noMatchesSkipped,
  };
}

/**
 * Evaluates a newly published active job against users' "Instant" smart alerts.
 * Strictly gated on `email_settings/automation.enabled === true` and `instantAlertsEnabled === true`.
 */
async function runInstantJobAlertForJob({
  db,
  job,
  apiKey = process.env.BREVO_API_KEY,
  senderEmail = process.env.BREVO_SENDER_EMAIL,
  unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET,
  fetchImpl = globalThis.fetch,
  nowMs = Date.now(),
} = {}) {
  if (!db || !isJobEligibleForEmail(job, nowMs)) {
    return { skipped: true, reason: "job_not_eligible", sent: 0 };
  }

  const settingsSnap = await db.collection("email_settings").doc("automation").get();
  const settings = settingsSnap.exists ? settingsSnap.data() : {};
  if (settings.enabled !== true || settings.instantAlertsEnabled !== true) {
    return { skipped: true, reason: "instant_alerts_disabled", sent: 0 };
  }

  const quota = await getBrevoAccountQuota({ apiKey, fetchImpl });
  if (!quota.ok || (typeof quota.creditsRemaining === "number" && quota.creditsRemaining <= 0)) {
    return { skipped: true, reason: "quota_unavailable", sent: 0 };
  }

  const todayKey = new Date(nowMs).toISOString().split("T")[0];
  const todayStatsSnap = await db.collection("email_daily_stats").doc(todayKey).get();
  const sentToday = todayStatsSnap.exists ? Number(todayStatsSnap.data()?.sentCount || 0) : 0;
  const dailyLimit = Math.min(
    MAX_BREVO_FREE_DAILY_LIMIT,
    Math.max(1, Number(settings.dailyLimit) || MAX_BREVO_FREE_DAILY_LIMIT)
  );
  if (sentToday >= dailyLimit) {
    return { skipped: true, reason: "daily_send_cap_reached", sent: 0 };
  }

  const [alertsSnap, suppSnap] = await Promise.all([
    db.collectionGroup("alerts").where("frequency", "==", "Instant").get(),
    db.collection("email_suppressions").get(),
  ]);
  const suppressedEmails = new Set(suppSnap.docs.map((d) => normalizeEmail(d.data()?.email || d.id)));

  let sent = 0;
  let duplicatesSkipped = 0;

  for (const alertDoc of alertsSnap.docs) {
    if (sentToday + sent >= dailyLimit) break;
    const alert = alertDoc.data() || {};
    if (alert.active === false || alert.paused === true) continue;

    const userId = alertDoc.ref?.parent?.parent?.id;
    let recipientEmail = normalizeEmail(alert.email || "");
    let recipientName = alert.displayName || "";
    if (!recipientEmail && userId) {
      const userSnap = await db.collection("users").doc(userId).get();
      if (userSnap.exists) {
        const uData = userSnap.data() || {};
        if (uData.emailNotifications === false) continue;
        recipientEmail = normalizeEmail(uData.email || "");
        recipientName = recipientName || uData.displayName || "";
      }
    }

    if (!canReceiveDigestEmail({ email: recipientEmail, active: true }, suppressedEmails).allowed) continue;
    if (!matchesSubscriberPreferences(alert, job)) continue;

    const idempotencyKey = buildIdempotencyKey(recipientEmail, "instant", String(job.id));
    const existingLog = await db.collection("email_delivery_logs").doc(idempotencyKey).get();
    if (existingLog.exists) {
      duplicatesSkipped++;
      continue;
    }

    const preferenceSummary = buildPreferenceSummary([{ ...alert, alertTitle: alert.title || "" }]);
    const token = createUnsubscribeToken(recipientEmail, unsubscribeSecret);
    const rendered = renderJobDigestEmail({
      campaignType: "instant",
      jobs: [job],
      subscriberEmail: recipientEmail,
      recipientName,
      unsubscribeToken: token,
      preferenceSummary,
    });

    try {
      const res = await sendBrevoEmail({
        apiKey,
        senderEmail,
        toEmail: recipientEmail,
        toName: recipientName,
        subject: rendered.subject,
        htmlContent: rendered.htmlContent,
        textContent: rendered.textContent,
        headers: rendered.headers,
        tags: ["instant", rendered.utmCampaign],
        fetchImpl,
      });

      await db.collection("email_delivery_logs").doc(idempotencyKey).set({
        idempotencyKey,
        campaignType: "instant",
        periodKey: String(job.id),
        email: recipientEmail,
        messageId: res.messageId || null,
        status: "accepted_by_provider",
        jobIds: [job.id],
        createdAt: new Date(nowMs).toISOString(),
        monthKey: todayKey.slice(0, 7),
        dayKey: todayKey,
      });
      sent++;
    } catch (err) {
      await db.collection("email_delivery_logs").doc(`${idempotencyKey}_err_${Date.now()}`).set({
        idempotencyKey,
        campaignType: "instant",
        periodKey: String(job.id),
        email: recipientEmail,
        status: "failed",
        error: err?.message || "Instant alert send failed",
        createdAt: new Date(nowMs).toISOString(),
        monthKey: todayKey.slice(0, 7),
        dayKey: todayKey,
      });
    }
  }

  if (sent > 0) {
    await db.collection("email_daily_stats").doc(todayKey).set(
      {
        dayKey: todayKey,
        sentCount: sentToday + sent,
        updatedAt: new Date(nowMs).toISOString(),
      },
      { merge: true }
    );
  }

  return { skipped: false, sent, duplicatesSkipped };
}

/**
 * Reconciles pending unsubscribe tokens in newsletter_subscribers, validates HMAC/expiration/replay,
 * records consumed jti nonces, and syncs matching users docs.
 */
async function reconcilePendingUnsubscribes({
  db,
  unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET,
  nowMs = Date.now(),
} = {}) {
  if (!db) throw new Error("Firestore instance is required.");
  const snap = await db.collection("newsletter_subscribers").where("active", "==", false).limit(100).get();
  let reconciled = 0;
  let invalidOrExpiredTokens = 0;
  let replayedTokens = 0;

  for (const docSnap of snap.docs) {
    const data = docSnap.data() || {};
    if (!data.unsubscribeToken || data.unsubscribeReconciledAt) continue;

    const email = normalizeEmail(data.email || "");
    const jti = String(data.unsubscribeJti || "").trim();
    const exp = data.unsubscribeTokenExp;
    const valid = verifyUnsubscribeToken(email, data.unsubscribeToken, unsubscribeSecret, {
      exp,
      jti,
      nowMs,
    });

    if (!valid) {
      invalidOrExpiredTokens++;
      await docSnap.ref.set({ unsubscribeTokenStatus: "invalid_or_expired", unsubscribeReconciledAt: new Date(nowMs).toISOString() }, { merge: true });
      continue;
    }

    if (jti) {
      const replayRef = db.collection("email_unsubscribe_used").doc(jti);
      const replaySnap = await replayRef.get();
      if (replaySnap.exists) {
        replayedTokens++;
        await docSnap.ref.set({ unsubscribeTokenStatus: "replayed", unsubscribeReconciledAt: new Date(nowMs).toISOString() }, { merge: true });
        continue;
      }
      await replayRef.set({
        jti,
        emailHash: crypto.createHash("sha256").update(email).digest("hex"),
        consumedAt: new Date(nowMs).toISOString(),
        exp: exp || null,
      });
    }

    const usersSnap = await db.collection("users").where("email", "==", email).get();
    await Promise.all([
      docSnap.ref.set(
        {
          active: false,
          unsubscribeTokenStatus: "verified",
          unsubscribeReconciledAt: new Date(nowMs).toISOString(),
        },
        { merge: true }
      ),
      ...usersSnap.docs.map((uDoc) =>
        uDoc.ref.set(
          {
            emailNotifications: false,
            dailyReminder: false,
            weeklyReminder: false,
            updatedAt: new Date(nowMs).toISOString(),
          },
          { merge: true }
        )
      ),
    ]);
    reconciled++;
  }

  return { reconciled, invalidOrExpiredTokens, replayedTokens };
}

module.exports = {
  MAX_BREVO_FREE_DAILY_LIMIT,
  UNSUBSCRIBE_TOKEN_TTL_MS,
  maskEmail,
  createUnsubscribeToken,
  verifyUnsubscribeToken,
  isJobEligibleForEmail,
  matchesSubscriberPreferences,
  buildPreferenceSummary,
  selectJobsForSubscriber,
  hasVerifiableConsent,
  canReceiveDigestEmail,
  buildPeriodKey,
  buildIdempotencyKey,
  renderJobDigestEmail,
  runScheduledDigestCampaign,
  runInstantJobAlertForJob,
  reconcilePendingUnsubscribes,
};
