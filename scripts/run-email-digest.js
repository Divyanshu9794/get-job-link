import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const admin = require(path.join(ROOT_DIR, "functions", "node_modules", "firebase-admin"));
const {
  isValidEmail,
  normalizeEmail,
  sanitizeSubscriberId,
  getBrevoAccountQuota,
  sendBrevoEmail,
  sendTestBrevoEmail,
} = require(path.join(ROOT_DIR, "functions", "brevoEmailService.js"));
const {
  maskEmail,
  isJobEligibleForEmail,
  buildPreferenceSummary,
  selectJobsForSubscriber,
  renderJobDigestEmail,
  runScheduledDigestCampaign,
  runInstantJobAlertForJob,
  reconcilePendingUnsubscribes,
} = require(path.join(ROOT_DIR, "functions", "emailDigestEngine.js"));

function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (const token of argv) {
    if (!token.startsWith("--")) continue;
    const eqIdx = token.indexOf("=");
    if (eqIdx === -1) {
      args[token.slice(2)] = true;
    } else {
      args[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
    }
  }
  return args;
}

function parseServiceAccountValue(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    return JSON.parse(trimmed);
  }
  const decoded = Buffer.from(trimmed, "base64").toString("utf8").trim();
  if (decoded.startsWith("{")) {
    return JSON.parse(decoded);
  }
  throw new Error("Service account environment variable is not valid JSON or base64-encoded JSON.");
}

function loadServiceAccount() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT;
  if (rawJson && String(rawJson).trim()) {
    return parseServiceAccountValue(rawJson);
  }
  const candidatePaths = [
    path.join(ROOT_DIR, "service-account.json"),
    path.join(ROOT_DIR, "functions", "service-account.json"),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, "utf-8"));
    }
  }
  return null;
}

function initFirestore() {
  if (!admin.apps.length) {
    const sa = loadServiceAccount();
    if (!sa) {
      throw new Error(
        "Missing Firebase service account credentials. Configure FIREBASE_SERVICE_ACCOUNT or FIREBASE_SERVICE_ACCOUNT_JSON in GitHub Actions Secrets (or place service-account.json locally)."
      );
    }
    admin.initializeApp({
      credential: admin.credential.cert(sa),
      projectId: sa.project_id || process.env.GCLOUD_PROJECT || "get-job-link",
    });
  }
  return admin.firestore();
}

/**
 * Polls Brevo SMTP statistics events so delivery confirmations, bounces, and complaints
 * are synced into Firestore without requiring a Cloud Functions webhook endpoint.
 */
async function syncBrevoDeliveryEvents(db, apiKey = process.env.BREVO_API_KEY) {
  if (!apiKey) return { synced: 0, skipped: true, reason: "missing_api_key" };

  const res = await fetch("https://api.brevo.com/v3/smtp/statistics/events?limit=50", {
    headers: { Accept: "application/json", "api-key": apiKey },
  });
  if (!res.ok) {
    return { synced: 0, skipped: true, reason: `brevo_events_http_${res.status}` };
  }

  const data = await res.json().catch(() => ({}));
  const events = Array.isArray(data.events) ? data.events : [];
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

  let synced = 0;
  let suppressed = 0;
  const nowIso = new Date().toISOString();

  // Batch messageId lookups (up to 30 per query) instead of 50 sequential Firestore queries
  const messageIds = Array.from(
    new Set(
      events
        .filter((ev) => statusMap[String(ev.event || "").toLowerCase()])
        .map((ev) => ev.messageId || ev["message-id"] || null)
        .filter(Boolean)
    )
  );
  const logsByMessageId = new Map();
  for (let i = 0; i < messageIds.length; i += 30) {
    const chunk = messageIds.slice(i, i + 30);
    const logSnap = await db.collection("email_delivery_logs").where("messageId", "in", chunk).get();
    for (const docSnap of logSnap.docs) {
      const mId = docSnap.data()?.messageId;
      if (!mId) continue;
      if (!logsByMessageId.has(mId)) logsByMessageId.set(mId, []);
      logsByMessageId.get(mId).push(docSnap);
    }
  }

  for (const ev of events) {
    const mapped = statusMap[String(ev.event || "").toLowerCase()];
    if (!mapped) continue;

    const messageId = ev.messageId || ev["message-id"] || null;
    if (messageId) {
      const matchingLogs = logsByMessageId.get(messageId) || [];
      for (const docSnap of matchingLogs) {
        if (docSnap.data()?.status !== mapped) {
          await docSnap.ref.set(
            {
              status: mapped,
              providerEvent: ev.event,
              webhookUpdatedAt: nowIso,
              ...(mapped === "delivered" ? { deliveredAt: ev.date || nowIso } : {}),
            },
            { merge: true }
          );
          synced++;
        }
      }
    }

    const email = normalizeEmail(ev.email || "");
    if (isValidEmail(email) && ["hard_bounce", "complaint", "blocked"].includes(mapped)) {
      const subId = sanitizeSubscriberId(email);
      await Promise.all([
        db.collection("email_suppressions").doc(subId).set(
          { email, reason: mapped, providerEvent: ev.event, createdAt: nowIso },
          { merge: true }
        ),
        db.collection("newsletter_subscribers").doc(subId).set(
          {
            email,
            active: false,
            suppressed: true,
            bounceType: mapped === "hard_bounce" ? "hard" : mapped,
            complained: mapped === "complaint",
            updatedAt: nowIso,
          },
          { merge: true }
        ),
      ]);
      suppressed++;
    }
  }

  return { synced, suppressed, inspected: events.length };
}

async function runCli() {
  const args = parseArgs();
  const mode = String(args.mode || process.env.EMAIL_MODE || "test-connection").trim();
  const campaignType = String(args.type || process.env.CAMPAIGN_TYPE || "daily").trim();
  const dryRun = Boolean(args["dry-run"] || process.env.DRY_RUN === "true");
  const recipientEmail = normalizeEmail(args.to || process.env.TEST_RECIPIENT_EMAIL || "");

  const db = initFirestore();

  if (mode === "test-connection") {
    const [autoSnap, jobsSnap, quota] = await Promise.all([
      db.collection("email_settings").doc("automation").get(),
      db.collection("jobs").orderBy("createdAt", "desc").limit(25).get(),
      getBrevoAccountQuota(),
    ]);
    const eligibleJobs = jobsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((j) => isJobEligibleForEmail(j));
    console.log("Connection Check:", JSON.stringify({
      firestoreConnected: true,
      automationEnabled: autoSnap.exists ? Boolean(autoSnap.data()?.enabled) : false,
      eligibleRecentJobs: eligibleJobs.length,
      brevoConfigured: quota.configured,
      brevoOk: quota.ok || false,
      brevoPlan: quota.planType || null,
      brevoCreditsRemaining: typeof quota.creditsRemaining === "number" ? quota.creditsRemaining : null,
    }, null, 2));
    if (!quota.ok) process.exitCode = 1;
    return;
  }

  if (mode === "preview") {
    const lookbackHours = campaignType === "weekly" ? 7 * 24 : 48;
    const jobsSnap = await db.collection("jobs").orderBy("createdAt", "desc").limit(150).get();
    const allJobs = jobsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const selected = selectJobsForSubscriber({}, allJobs, { hours: lookbackHours, maxJobs: 6 });
    const rendered = renderJobDigestEmail({
      campaignType,
      jobs: selected,
      subscriberEmail: "preview@getjoblink.in",
      recipientName: "Preview",
    });
    console.log("Digest Preview:", JSON.stringify({
      campaignType,
      jobsEvaluated: allJobs.length,
      jobsSelected: selected.length,
      subject: rendered.subject,
      sampleJobs: selected.map((j) => ({ id: j.id, title: j.title, company: j.company })),
    }, null, 2));
    return;
  }

  if (mode === "send-test-email") {
    if (!isValidEmail(recipientEmail)) {
      throw new Error("Valid --to=<email> or TEST_RECIPIENT_EMAIL is required.");
    }
    const result = await sendTestBrevoEmail({ toEmail: recipientEmail });
    const nowIso = result.acceptedAt || new Date().toISOString();
    const dayKey = nowIso.split("T")[0];
    await Promise.all([
      db.collection("email_delivery_logs").add({
        campaignType: "integration_test",
        email: recipientEmail,
        messageId: result.messageId || null,
        status: "accepted_by_provider",
        sender: result.sender,
        triggeredBy: process.env.GITHUB_ACTOR || "cli_runner",
        createdAt: nowIso,
        dayKey,
        monthKey: dayKey.slice(0, 7),
      }),
      db.collection("email_settings").doc("status").set(
        {
          lastTestEmail: {
            recipientEmail: maskEmail(recipientEmail),
            mode: "send-test-email",
            messageId: result.messageId || null,
            status: "accepted_by_provider",
            sender: result.sender,
            sentAt: nowIso,
            triggeredBy: process.env.GITHUB_ACTOR || "cli_runner",
          },
        },
        { merge: true }
      ),
    ]);
    console.log("Test Email Sent:", JSON.stringify({
      ok: true,
      deliveryState: result.deliveryState,
      messageId: result.messageId,
      recipient: maskEmail(recipientEmail),
    }, null, 2));
    return;
  }

  if (mode === "send-test-digest") {
    if (!isValidEmail(recipientEmail)) {
      throw new Error("Valid --to=<email> or TEST_RECIPIENT_EMAIL is required.");
    }
    const subId = sanitizeSubscriberId(recipientEmail);
    const [jobsSnap, subSnap, usersSnap] = await Promise.all([
      db.collection("jobs").orderBy("createdAt", "desc").limit(80).get(),
      db.collection("newsletter_subscribers").doc(subId).get(),
      db.collection("users").where("email", "==", recipientEmail).limit(1).get(),
    ]);

    const allJobs = jobsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const subData = subSnap.exists ? subSnap.data() || {} : null;
    const userDoc = !usersSnap.empty ? { uid: usersSnap.docs[0].id, ...usersSnap.docs[0].data() } : null;

    const profiles = [];
    if (subData || userDoc?.preferences) {
      const uPrefs = userDoc?.preferences || {};
      profiles.push({
        ...(subData || {}),
        preferredRoles: subData?.rolePreference ? undefined : uPrefs.preferredRoles,
        skills: subData?.skills || uPrefs.skills,
        preferredLocations: subData?.locationPreference ? undefined : uPrefs.preferredLocations,
        experienceLevel: subData?.experienceLevel || uPrefs.experienceLevel,
        isRemoteOnly: subData?.isRemoteOnly !== undefined ? subData.isRemoteOnly : uPrefs.workMode === "Remote",
      });
    }

    if (userDoc?.uid) {
      const alertsSnap = await db.collection("users").doc(userDoc.uid).collection("alerts").get();
      for (const aDoc of alertsSnap.docs) {
        const alert = aDoc.data() || {};
        if (alert.active === false || alert.paused === true) continue;
        profiles.push({ ...alert, alertTitle: alert.title || "" });
      }
    }

    const activeProfiles = profiles.length > 0 ? profiles : [{}];
    let selected = selectJobsForSubscriber(activeProfiles, allJobs, {
      hours: campaignType === "weekly" ? 7 * 24 : 48,
      maxJobs: 6,
    });
    if (selected.length === 0) {
      selected = allJobs.filter((j) => isJobEligibleForEmail(j)).slice(0, 6);
    }
    if (selected.length === 0) {
      throw new Error("No eligible active jobs found in Firestore to build a test digest.");
    }

    const preferenceSummary = profiles.length > 0 ? buildPreferenceSummary(profiles) : "";
    const recipientName = subData?.displayName || subData?.name || userDoc?.displayName || "";
    const rendered = renderJobDigestEmail({
      campaignType,
      jobs: selected,
      subscriberEmail: recipientEmail,
      recipientName,
      preferenceSummary,
    });
    const res = await sendBrevoEmail({
      toEmail: recipientEmail,
      toName: recipientName,
      subject: `[TEST] ${rendered.subject}`,
      htmlContent: rendered.htmlContent,
      textContent: rendered.textContent,
      headers: rendered.headers,
      tags: [`${campaignType}_test_digest`, rendered.utmCampaign],
    });
    const nowIso = res.acceptedAt || new Date().toISOString();
    const dayKey = nowIso.split("T")[0];
    await Promise.all([
      db.collection("email_delivery_logs").add({
        campaignType: `${campaignType}_test_digest`,
        email: recipientEmail,
        messageId: res.messageId || null,
        status: "accepted_by_provider",
        jobIds: selected.map((j) => j.id),
        preferenceSummary: preferenceSummary || "General test digest",
        createdAt: nowIso,
        dayKey,
        monthKey: dayKey.slice(0, 7),
      }),
      db.collection("email_settings").doc("status").set(
        {
          lastTestEmail: {
            recipientEmail: maskEmail(recipientEmail),
            mode: `${campaignType}_test_digest`,
            messageId: res.messageId || null,
            status: "accepted_by_provider",
            sender: process.env.BREVO_SENDER_EMAIL || "jobs@getjoblink.in",
            sentAt: nowIso,
            triggeredBy: process.env.GITHUB_ACTOR || "cli_runner",
          },
        },
        { merge: true }
      ),
    ]);
    console.log("Single Test Digest Sent:", JSON.stringify({
      ok: true,
      campaignType,
      jobsIncluded: selected.length,
      preferenceSummary: preferenceSummary || null,
      messageId: res.messageId,
      recipient: maskEmail(recipientEmail),
    }, null, 2));
    return;
  }

  if (mode === "reconcile-unsubscribes") {
    const res = await reconcilePendingUnsubscribes({ db });
    console.log("Unsubscribe Reconciliation:", JSON.stringify(res, null, 2));
    return;
  }

  if (mode === "sync-brevo-events") {
    const res = await syncBrevoDeliveryEvents(db);
    console.log("Brevo Events Sync:", JSON.stringify(res, null, 2));
    return;
  }

  if (mode === "daily" || mode === "weekly") {
    const settingsSnap = await db.collection("email_settings").doc("automation").get();
    const settings = settingsSnap.exists ? settingsSnap.data() : {};
    if (!dryRun && settings.enabled !== true) {
      console.log("Scheduled Digest Skipped:", JSON.stringify({ skipped: true, reason: "automation_disabled", campaignType: mode }));
      return;
    }
    const unsubRes = await reconcilePendingUnsubscribes({ db });
    const eventSync = await syncBrevoDeliveryEvents(db).catch((e) => ({ skipped: true, reason: e.message }));
    const summary = await runScheduledDigestCampaign({
      db,
      campaignType: mode,
      dryRun,
    });
    console.log("Scheduled Digest Summary:", JSON.stringify({ unsubRes, eventSync, summary }, null, 2));
    return;
  }

  if (mode === "instant-poll") {
    const settingsSnap = await db.collection("email_settings").doc("automation").get();
    const settings = settingsSnap.exists ? settingsSnap.data() : {};
    if (settings.enabled !== true || settings.instantAlertsEnabled !== true) {
      console.log("Instant Poll Skipped:", JSON.stringify({ skipped: true, reason: "instant_alerts_disabled" }));
      return;
    }

    const cutoffMs = Date.now() - 6 * 60 * 60 * 1000;
    const jobsSnap = await db
      .collection("jobs")
      .where("createdAt", ">=", cutoffMs)
      .orderBy("createdAt", "desc")
      .limit(10)
      .get();

    let totalSent = 0;
    let totalDupes = 0;
    for (const d of jobsSnap.docs) {
      const job = { id: d.id, ...d.data() };
      if (!isJobEligibleForEmail(job)) continue;
      if (dryRun) {
        totalSent++;
        continue;
      }
      const res = await runInstantJobAlertForJob({ db, job });
      totalSent += res.sent || 0;
      totalDupes += res.duplicatesSkipped || 0;
    }
    console.log("Instant Poll Summary:", JSON.stringify({ dryRun, jobsScanned: jobsSnap.size, totalSent, totalDupes }));
    return;
  }

  throw new Error(`Unsupported --mode="${mode}"`);
}

runCli().catch((err) => {
  const msg = String(err?.message || err);
  if (/RESOURCE_EXHAUSTED|Quota exceeded/i.test(msg)) {
    console.error(
      "run-email-digest failed: Firestore daily quota exhausted (RESOURCE_EXHAUSTED). " +
        "On the Spark free plan, the 50,000 daily read quota is shared across live traffic and scheduled workflows and resets at midnight PT (~1:30 PM IST). " +
        "Read-quota optimizations are active; consider upgrading to Blaze or reducing scheduled job/page reads if traffic exceeds 50k reads/day."
    );
  } else {
    console.error("run-email-digest failed:", msg);
  }
  process.exit(1);
});
