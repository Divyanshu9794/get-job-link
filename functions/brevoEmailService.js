const BREVO_SMTP_URL = "https://api.brevo.com/v3/smtp/email";
const BREVO_ACCOUNT_URL = "https://api.brevo.com/v3/account";
const DEFAULT_SENDER_NAME = "GetJobLink";
const DEFAULT_SENDER_EMAIL = "jobs@getjoblink.in";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isValidEmail(email) {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  if (trimmed.length > 254) return false;
  return EMAIL_REGEX.test(trimmed);
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function sanitizeSubscriberId(email) {
  return normalizeEmail(email).replace(/[^a-z0-9]/g, "_");
}

function sanitizeHeaderValue(val = "") {
  return String(val || "").replace(/[\r\n]+/g, " ").trim();
}

/**
 * Queries Brevo account info and remaining email credits without exposing credentials.
 */
async function getBrevoAccountQuota({
  apiKey = process.env.BREVO_API_KEY,
  fetchImpl = globalThis.fetch,
  timeoutMs = 8000,
} = {}) {
  if (!apiKey) {
    return {
      configured: false,
      error: "BREVO_API_KEY secret is not configured.",
    };
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("Fetch API is unavailable in this runtime.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(BREVO_ACCOUNT_URL, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "api-key": apiKey,
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        configured: true,
        ok: false,
        statusCode: res.status,
        error: `Brevo account check failed (HTTP ${res.status})${errText ? `: ${errText.slice(0, 140)}` : ""}`,
      };
    }

    const data = await res.json();
    const plans = Array.isArray(data.plan) ? data.plan : [];
    const activePlan = plans.find((p) => p.creditsType === "sendLimit") || plans[0] || null;
    return {
      configured: true,
      ok: true,
      planType: activePlan?.type || "free",
      creditsRemaining: typeof activePlan?.credits === "number" ? activePlan.credits : null,
      email: data.email || null,
      companyName: data.companyName || DEFAULT_SENDER_NAME,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      configured: true,
      ok: false,
      error: err?.name === "AbortError" ? "Brevo account request timed out" : err?.message || "Brevo account check failed",
    };
  }
}

/**
 * Sends a transactional email via Brevo v3 SMTP API with retry handling on transient 429/5xx.
 * Never logs or returns the API key.
 */
async function sendBrevoEmail({
  apiKey = process.env.BREVO_API_KEY,
  senderEmail = process.env.BREVO_SENDER_EMAIL || DEFAULT_SENDER_EMAIL,
  senderName = DEFAULT_SENDER_NAME,
  toEmail,
  toName = "",
  subject,
  htmlContent,
  textContent,
  headers = {},
  tags = [],
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRetries = 2,
} = {}) {
  if (!apiKey) {
    const err = new Error("BREVO_API_KEY secret is not configured.");
    err.code = "MISSING_BREVO_API_KEY";
    throw err;
  }
  if (!isValidEmail(senderEmail)) {
    const err = new Error("BREVO_SENDER_EMAIL is missing or invalid.");
    err.code = "INVALID_SENDER_EMAIL";
    throw err;
  }
  if (!isValidEmail(toEmail)) {
    const err = new Error("Recipient email address is invalid.");
    err.code = "INVALID_RECIPIENT_EMAIL";
    throw err;
  }
  if (!subject || !String(subject).trim()) {
    const err = new Error("Email subject is required.");
    err.code = "MISSING_SUBJECT";
    throw err;
  }
  if (!htmlContent && !textContent) {
    const err = new Error("Email HTML or text content is required.");
    err.code = "MISSING_CONTENT";
    throw err;
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("Fetch API is unavailable in this runtime.");
  }

  const cleanRecipient = normalizeEmail(toEmail);
  const cleanSender = normalizeEmail(senderEmail);

  const payload = {
    sender: {
      name: sanitizeHeaderValue(senderName) || DEFAULT_SENDER_NAME,
      email: cleanSender,
    },
    to: [
      {
        email: cleanRecipient,
        ...(toName ? { name: sanitizeHeaderValue(toName).slice(0, 100) } : {}),
      },
    ],
    subject: sanitizeHeaderValue(subject).slice(0, 200),
    ...(htmlContent ? { htmlContent: String(htmlContent) } : {}),
    ...(textContent ? { textContent: String(textContent) } : {}),
    ...(headers && Object.keys(headers).length > 0 ? { headers } : {}),
    ...(Array.isArray(tags) && tags.length > 0 ? { tags: tags.slice(0, 5) } : {}),
  };

  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(BREVO_SMTP_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
        const retryAfter = Number(res.headers?.get?.("retry-after") || "0");
        const backoffMs = retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : 700 * Math.pow(2, attempt);
        const bodyText = await res.text().catch(() => "");
        lastErr = new Error(`Brevo API temporary error HTTP ${res.status}${bodyText ? `: ${bodyText.slice(0, 180)}` : ""}`);
        lastErr.statusCode = res.status;
        if (attempt < maxRetries) {
          await sleep(backoffMs);
          continue;
        }
        throw lastErr;
      }

      const rawText = await res.text().catch(() => "");
      let parsed = {};
      try {
        parsed = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsed = { raw: rawText };
      }

      if (!res.ok) {
        const detail = parsed?.message || parsed?.code || rawText?.slice(0, 180) || `HTTP ${res.status}`;
        const err = new Error(`Brevo API rejected request (${res.status}): ${detail}`);
        err.statusCode = res.status;
        err.providerCode = parsed?.code || null;
        throw err;
      }

      return {
        ok: true,
        provider: "brevo",
        deliveryState: "accepted_by_provider",
        messageId: parsed.messageId || null,
        recipientEmail: cleanRecipient,
        sender: `${payload.sender.name} <${payload.sender.email}>`,
        acceptedAt: new Date().toISOString(),
      };
    } catch (err) {
      clearTimeout(timer);
      if (err?.code === "INVALID_RECIPIENT_EMAIL" || (err?.statusCode >= 400 && err?.statusCode < 500 && err?.statusCode !== 429)) {
        throw err;
      }
      lastErr = err?.name === "AbortError" ? new Error(`Brevo API request timed out after ${timeoutMs}ms`) : err;
      if (attempt < maxRetries) {
        await sleep(600 * Math.pow(2, attempt));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

/**
 * Sends the Phase 3 verification test email via Brevo.
 */
async function sendTestBrevoEmail({
  apiKey = process.env.BREVO_API_KEY,
  senderEmail = process.env.BREVO_SENDER_EMAIL || DEFAULT_SENDER_EMAIL,
  toEmail,
  fetchImpl = globalThis.fetch,
} = {}) {
  const subject = "GetJobLink Email Integration Test";
  const textContent = [
    "Congratulations! Your GetJobLink email notification system is successfully connected to Brevo.",
    "",
    "You will soon receive relevant technology job opportunities directly in your inbox.",
    "",
    "Explore verified daily tech jobs:",
    "https://getjoblink.in/",
    "",
    "Happy job hunting!",
    "Team GetJobLink",
  ].join("\n");

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0f172a;padding:22px 24px;color:#ffffff;">
        <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">GetJobLink</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Direct Company ATS Tech Jobs</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin:0 0 14px 0;font-weight:700;color:#0f172a;">
          Congratulations! Your GetJobLink email notification system is successfully connected to Brevo.
        </p>
        <p style="margin:0 0 14px 0;">
          You will soon receive relevant technology job opportunities directly in your inbox.
        </p>
        <p style="margin:0 0 18px 0;">
          Explore verified daily tech jobs:<br />
          <a href="https://getjoblink.in/" style="color:#2563eb;font-weight:600;text-decoration:none;">https://getjoblink.in/</a>
        </p>
        <a href="https://getjoblink.in/" style="display:inline-block;background:#2563eb;color:#ffffff;font-weight:700;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;">
          Explore Verified Tech Jobs
        </a>
        <p style="margin:20px 0 0 0;">
          Happy job hunting!<br />
          <strong>Team GetJobLink</strong>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return sendBrevoEmail({
    apiKey,
    senderEmail,
    senderName: DEFAULT_SENDER_NAME,
    toEmail,
    subject,
    htmlContent,
    textContent,
    tags: ["integration_test"],
    fetchImpl,
  });
}

module.exports = {
  BREVO_SMTP_URL,
  BREVO_ACCOUNT_URL,
  DEFAULT_SENDER_NAME,
  DEFAULT_SENDER_EMAIL,
  isValidEmail,
  normalizeEmail,
  sanitizeSubscriberId,
  getBrevoAccountQuota,
  sendBrevoEmail,
  sendTestBrevoEmail,
};
