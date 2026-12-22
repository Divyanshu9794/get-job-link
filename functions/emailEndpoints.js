const {
  isValidEmail,
  normalizeEmail,
  sanitizeSubscriberId,
  getBrevoAccountQuota,
  sendTestBrevoEmail,
} = require("./brevoEmailService");
const {
  MAX_BREVO_FREE_DAILY_LIMIT,
  verifyUnsubscribeToken,
  renderJobDigestEmail,
  isJobEligibleForEmail,
} = require("./emailDigestEngine");

const TEST_COOLDOWN_MS = 5000;
const TEST_WINDOW_MS = 10 * 60 * 1000;
const TEST_MAX_PER_WINDOW = 5;

function setCors(res, methods = "GET, POST, OPTIONS") {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.set("Access-Control-Allow-Methods", methods);
}

/**
 * Phase 3: Authenticated admin-only single test email endpoint with Firestore rate limiting.
 */
async function handleSendTestEmail({
  req,
  res,
  db,
  authenticateAdminFn,
  fetchImpl = globalThis.fetch,
} = {}) {
  setCors(res, "POST, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).send("");
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  const adminUser = await authenticateAdminFn(req, res);
  if (!adminUser) return;

  const recipientEmail = normalizeEmail(req.body?.recipientEmail || "");
  if (!isValidEmail(recipientEmail)) {
    return res.status(400).json({ error: "Please provide a valid recipient email address." });
  }

  // Enforce backend rate limit on test email sends
  const rateRef = db.collection("email_settings").doc("test_rate_limit");
  const nowMs = Date.now();
  let rateLimitedReason = null;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(rateRef);
    const data = snap.exists ? snap.data() : {};
    const lastSentAt = Number(data.lastSentAt || 0);
    if (lastSentAt && nowMs - lastSentAt < TEST_COOLDOWN_MS) {
      rateLimitedReason = "Please wait a few seconds before sending another test email.";
      return;
    }
    const recentTimestamps = Array.isArray(data.timestamps)
      ? data.timestamps.filter((ts) => typeof ts === "number" && nowMs - ts < TEST_WINDOW_MS)
      : [];
    if (recentTimestamps.length >= TEST_MAX_PER_WINDOW) {
      rateLimitedReason = "Test email rate limit reached (max 5 per 10 minutes).";
      return;
    }
    tx.set(
      rateRef,
      {
        lastSentAt: nowMs,
        timestamps: [...recentTimestamps, nowMs],
        lastAdminEmail: adminUser.email || "",
      },
      { merge: true }
    );
  });

  if (rateLimitedReason) {
    return res.status(429).json({ error: rateLimitedReason });
  }

  const todayKey = new Date(nowMs).toISOString().split("T")[0];
  const monthKey = todayKey.slice(0, 7);
  const statusRef = db.collection("email_settings").doc("status");

  try {
    const result = await sendTestBrevoEmail({
      toEmail: recipientEmail,
      fetchImpl,
    });

    const logEntry = {
      campaignType: "integration_test",
      email: recipientEmail,
      messageId: result.messageId || null,
      status: "accepted_by_provider",
      sender: result.sender,
      triggeredBy: adminUser.email || "admin",
      createdAt: result.acceptedAt,
      dayKey: todayKey,
      monthKey,
    };

    await Promise.all([
      db.collection("email_delivery_logs").add(logEntry),
      statusRef.set(
        {
          lastTestEmail: {
            recipientEmail,
            messageId: result.messageId || null,
            status: "accepted_by_provider",
            sender: result.sender,
            sentAt: result.acceptedAt,
            triggeredBy: adminUser.email || "admin",
            error: null,
          },
        },
        { merge: true }
      ),
    ]);

    return res.status(200).json({
      ok: true,
      status: "accepted_by_provider",
      messageId: result.messageId,
      recipientEmail,
      sender: result.sender,
      acceptedAt: result.acceptedAt,
      note: "Accepted by Brevo API. Confirm final inbox delivery and check Brevo delivery events.",
    });
  } catch (err) {
    const errMsg = err?.message || "Failed to send test email via Brevo.";
    await Promise.all([
      db.collection("email_delivery_logs").add({
        campaignType: "integration_test",
        email: recipientEmail,
        status: "failed",
        error: errMsg,
        triggeredBy: adminUser.email || "admin",
        createdAt: new Date(nowMs).toISOString(),
        dayKey: todayKey,
        monthKey,
      }),
      statusRef.set(
        {
          lastTestEmail: {
            recipientEmail,
            messageId: null,
            status: "failed",
            sentAt: new Date(nowMs).toISOString(),
            triggeredBy: adminUser.email || "admin",
            error: errMsg,
          },
        },
        { merge: true }
      ),
    ]).catch(() => {});

    return res.status(err?.statusCode === 400 ? 400 : 502).json({
      ok: false,
      error: errMsg,
    });
  }
}

/**
 * Admin dashboard metrics, Brevo quota, automation toggles, and digest preview endpoint.
 */
async function handleEmailAdminAction({
  req,
  res,
  db,
  authenticateAdminFn,
  fetchImpl = globalThis.fetch,
} = {}) {
  setCors(res, "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).send("");

  const adminUser = await authenticateAdminFn(req, res);
  if (!adminUser) return;

  const action = String(req.body?.action || req.query?.action || "status").trim();

  if (action === "sendTestEmail") {
    return handleSendTestEmail({ req, res, db, authenticateAdminFn: async () => adminUser, fetchImpl });
  }

  try {
    if (action === "status") {
      const now = new Date();
      const todayKey = now.toISOString().split("T")[0];
      const monthKey = todayKey.slice(0, 7);

      const [
        autoSnap,
        statusSnap,
        todayStatsSnap,
        subsSnap,
        suppSnap,
        logsSnap,
        campaignsSnap,
        quota,
      ] = await Promise.all([
        db.collection("email_settings").doc("automation").get(),
        db.collection("email_settings").doc("status").get(),
        db.collection("email_daily_stats").doc(todayKey).get(),
        db.collection("newsletter_subscribers").get(),
        db.collection("email_suppressions").get(),
        db.collection("email_delivery_logs").where("monthKey", "==", monthKey).get(),
        db.collection("email_campaigns").orderBy("createdAt", "desc").limit(10).get(),
        getBrevoAccountQuota({ fetchImpl }),
      ]);

      const automation = {
        enabled: false,
        instantAlertsEnabled: false,
        dailyLimit: MAX_BREVO_FREE_DAILY_LIMIT,
        ...(autoSnap.exists ? autoSnap.data() : {}),
      };
      const statusData = statusSnap.exists ? statusSnap.data() : {};
      const emailsSentToday = todayStatsSnap.exists ? Number(todayStatsSnap.data()?.sentCount || 0) : 0;

      const subs = subsSnap.docs.map((d) => d.data() || {});
      const totalSubscribers = subs.length;
      const verifiedSubscribers = subs.filter(
        (s) => isValidEmail(s.email) && s.consentVerified !== false && s.suppressed !== true
      ).length;
      const activeSubscribers = subs.filter(
        (s) => s.active !== false && !s.unsubscribedAt && s.suppressed !== true && s.bounceType !== "hard"
      ).length;
      const unsubscribes = subs.filter((s) => s.active === false || Boolean(s.unsubscribedAt)).length;

      const monthLogs = logsSnap.docs.map((d) => d.data() || {});
      let emailsSentThisMonth = 0;
      let successfulDeliveries = 0;
      let failedDeliveries = 0;
      let bounces = 0;

      for (const log of monthLogs) {
        if (log.status !== "failed") emailsSentThisMonth++;
        if (log.status === "delivered") successfulDeliveries++;
        else if (log.status === "failed") failedDeliveries++;
        else if (log.status === "hard_bounce" || log.status === "soft_bounce" || log.status === "blocked") {
          bounces++;
        }
      }

      const campaigns = campaignsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const lastCampaign = campaigns[0] || null;

      return res.status(200).json({
        ok: true,
        automation,
        quota,
        lastTestEmail: statusData.lastTestEmail || null,
        metrics: {
          totalSubscribers,
          verifiedSubscribers,
          activeSubscribers,
          suppressedCount: suppSnap.size,
          emailsSentToday,
          emailsSentThisMonth,
          successfulDeliveries,
          failedDeliveries,
          bounces,
          unsubscribes,
        },
        lastCampaign,
        recentCampaigns: campaigns,
      });
    }

    if (action === "updateAutomation") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
      const enabled = Boolean(req.body?.enabled);
      const instantAlertsEnabled = Boolean(req.body?.instantAlertsEnabled);
      const dailyLimit = Math.min(
        MAX_BREVO_FREE_DAILY_LIMIT,
        Math.max(1, Number(req.body?.dailyLimit) || MAX_BREVO_FREE_DAILY_LIMIT)
      );

      const nextConfig = {
        enabled,
        instantAlertsEnabled,
        dailyLimit,
        updatedBy: adminUser.email || "",
        updatedAt: new Date().toISOString(),
      };
      await db.collection("email_settings").doc("automation").set(nextConfig, { merge: true });
      return res.status(200).json({ ok: true, automation: nextConfig });
    }

    if (action === "previewDigest") {
      const campaignType = req.body?.campaignType === "weekly" ? "weekly" : "daily";
      const snap = await db.collection("jobs").orderBy("createdAt", "desc").limit(30).get();
      const eligible = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((j) => isJobEligibleForEmail(j))
        .slice(0, 6);

      const rendered = renderJobDigestEmail({
        campaignType,
        jobs: eligible,
        subscriberEmail: adminUser.email || "preview@getjoblink.in",
        recipientName: "Preview",
      });
      return res.status(200).json({
        ok: true,
        subject: rendered.subject,
        jobCount: eligible.length,
        htmlContent: rendered.htmlContent,
        textContent: rendered.textContent,
      });
    }

    return res.status(400).json({ error: `Unsupported action: ${action}` });
  } catch (err) {
    console.error("emailAdminAction error:", err);
    return res.status(500).json({ error: err?.message || "Email admin action failed" });
  }
}

/**
 * Public 1-click RFC 8058 & token-verified unsubscribe endpoint.
 */
async function handlePublicUnsubscribe({ req, res, db } = {}) {
  setCors(res, "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).send("");

  const email = normalizeEmail(req.body?.email || req.query?.email || "");
  const token = String(req.body?.token || req.query?.token || "").trim();
  const mode = req.body?.mode === "weekly" || req.query?.mode === "weekly" ? "weekly" : "all";

  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: "Invalid email address." });
  }
  if (!verifyUnsubscribeToken(email, token)) {
    return res.status(403).json({ ok: false, error: "Invalid or expired unsubscribe token." });
  }

  const subId = sanitizeSubscriberId(email);
  const nowIso = new Date().toISOString();

  await db.collection("newsletter_subscribers").doc(subId).set(
    {
      email,
      active: mode === "weekly",
      ...(mode === "weekly" ? { frequency: "weekly" } : { unsubscribedAt: nowIso }),
      unsubscribeSource: "one_click_token",
      updatedAt: nowIso,
    },
    { merge: true }
  );

  const usersSnap = await db.collection("users").where("email", "==", email).get();
  await Promise.all(
    usersSnap.docs.map((uDoc) =>
      uDoc.ref.set(
        mode === "weekly"
          ? { emailNotifications: true, dailyReminder: false, weeklyReminder: true, updatedAt: nowIso }
          : { emailNotifications: false, dailyReminder: false, weeklyReminder: false, updatedAt: nowIso },
        { merge: true }
      )
    )
  );

  if (req.method === "POST" && req.headers["content-type"]?.includes("application/x-www-form-urlencoded")) {
    return res.status(200).send("Unsubscribed");
  }
  return res.status(200).json({ ok: true, email, mode });
}

/**
 * Brevo webhook listener for delivery, bounce, spam complaint, and unsubscribe events.
 */
async function handleBrevoWebhook({ req, res, db } = {}) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  const expectedSecret = process.env.BREVO_WEBHOOK_SECRET || "";
  if (expectedSecret) {
    const provided = req.headers["x-brevo-webhook-secret"] || req.query?.secret || "";
    if (provided !== expectedSecret) {
      return res.status(401).json({ error: "Unauthorized webhook signature." });
    }
  }

  const event = req.body || {};
  const eventType = String(event.event || "").toLowerCase();
  const email = normalizeEmail(event.email || "");
  const messageId = event["message-id"] || event.messageId || null;
  const nowIso = new Date().toISOString();

  const statusMap = {
    delivered: "delivered",
    soft_bounce: "soft_bounce",
    hard_bounce: "hard_bounce",
    invalid_email: "hard_bounce",
    blocked: "blocked",
    spam: "complaint",
    complaint: "complaint",
    unsubscribed: "unsubscribed",
  };
  const mappedStatus = statusMap[eventType];
  if (!mappedStatus) {
    return res.status(200).json({ ok: true, ignored: true, eventType });
  }

  const ops = [];
  if (messageId) {
    const logSnap = await db.collection("email_delivery_logs").where("messageId", "==", messageId).limit(5).get();
    logSnap.docs.forEach((docSnap) => {
      ops.push(
        docSnap.ref.set(
          {
            status: mappedStatus,
            providerEvent: eventType,
            webhookUpdatedAt: nowIso,
            ...(mappedStatus === "delivered" ? { deliveredAt: nowIso } : {}),
          },
          { merge: true }
        )
      );
    });
  }

  if (isValidEmail(email)) {
    const subId = sanitizeSubscriberId(email);
    if (mappedStatus === "hard_bounce" || mappedStatus === "complaint" || mappedStatus === "blocked") {
      ops.push(
        db.collection("email_suppressions").doc(subId).set(
          {
            email,
            reason: mappedStatus,
            providerEvent: eventType,
            createdAt: nowIso,
          },
          { merge: true }
        ),
        db.collection("newsletter_subscribers").doc(subId).set(
          {
            email,
            active: false,
            suppressed: true,
            bounceType: mappedStatus === "hard_bounce" ? "hard" : mappedStatus,
            complained: mappedStatus === "complaint",
            updatedAt: nowIso,
          },
          { merge: true }
        )
      );
    } else if (mappedStatus === "unsubscribed") {
      ops.push(
        db.collection("newsletter_subscribers").doc(subId).set(
          {
            email,
            active: false,
            unsubscribedAt: nowIso,
            unsubscribeSource: "brevo_webhook",
            updatedAt: nowIso,
          },
          { merge: true }
        )
      );
    }
  }

  await Promise.all(ops);
  return res.status(200).json({ ok: true, processed: mappedStatus });
}

module.exports = {
  handleSendTestEmail,
  handleEmailAdminAction,
  handlePublicUnsubscribe,
  handleBrevoWebhook,
};
