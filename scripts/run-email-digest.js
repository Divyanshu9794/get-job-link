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

function loadServiceAccount() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT;
  if (rawJson) {
    return JSON.parse(rawJson);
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
    if (sa) {
      admin.initializeApp({ credential: admin.credential.cert(sa) });
    } else {
      admin.initializeApp();
    }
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

  for (const ev of events) {
    const mapped = statusMap[String(ev.event || "").toLowerCase()];
    if (!mapped) continue;

    const messageId = ev.messageId || ev["message-id"] || null;
    if (messageId) {
      const logSnap = await db.collection("email_delivery_logs").where("messageId", "==", messageId).limit(3).get();
      for (const docSnap of logSnap.docs) {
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
    const jobsSnap = await db.collection("jobs").orderBy("createdAt", "desc").limit(150).get();
    const allJobs = jobsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    let selected = selectJobsForSubscriber({}, allJobs, {
      hours: campaignType === "weekly" ? 7 * 24 : 48,
      maxJobs: 6,
    });
    if (selected.length === 0) {
      selected = allJobs.filter((j) => isJobEligibleForEmail(j)).slice(0, 6);
    }
    if (selected.length === 0) {
      throw new Error("No eligible active jobs found in Firestore to build a test digest.");
    }
    const rendered = renderJobDigestEmail({
      campaignType,
      jobs: selected,
      subscriberEmail: recipientEmail,
      recipientName: "Divyanshu",
    });
    const res = await sendBrevoEmail({
      toEmail: recipientEmail,
      subject: `[TEST] ${rendered.subject}`,
      htmlContent: rendered.htmlContent,
      textContent: rendered.textContent,
      headers: rendered.headers,
      tags: [`${campaignType}_test_digest`, rendered.utmCampaign],
    });
    const nowIso = res.acceptedAt || new Date().toISOString();
    const dayKey = nowIso.split("T")[0];
    await db.collection("email_delivery_logs").add({
      campaignType: `${campaignType}_test_digest`,
      email: recipientEmail,
      messageId: res.messageId || null,
      status: "accepted_by_provider",
      jobIds: selected.map((j) => j.id),
      createdAt: nowIso,
      dayKey,
      monthKey: dayKey.slice(0, 7),
    });
    console.log("Single Test Digest Sent:", JSON.stringify({
      ok: true,
      campaignType,
      jobsIncluded: selected.length,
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
    const unsubRes = await reconcilePendingUnsubscribes({ db });
    const settingsSnap = await db.collection("email_settings").doc("automation").get();
    const settings = settingsSnap.exists ? settingsSnap.data() : {};
    if (settings.enabled !== true || settings.instantAlertsEnabled !== true) {
      console.log("Instant Poll Skipped:", JSON.stringify({ skipped: true, reason: "instant_alerts_disabled", unsubRes }));
      return;
    }

    const cutoffMs = Date.now() - 90 * 60 * 1000;
    const jobsSnap = await db
      .collection("jobs")
      .where("createdAt", ">=", cutoffMs)
      .orderBy("createdAt", "desc")
      .limit(20)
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
    console.log("Instant Poll Summary:", JSON.stringify({ dryRun, jobsScanned: jobsSnap.size, totalSent, totalDupes, unsubRes }));
    return;
  }

  throw new Error(`Unsupported --mode="${mode}"`);
}

runCli().catch((err) => {
  console.error("run-email-digest failed:", err?.message || err);
  process.exit(1);
});
