import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  dispatchEmailTestWorkflow,
  dispatchDigestCampaignWorkflow,
  getDigestWorkflowUrl,
  isValidRecipientEmail,
} from "../adminEmailDispatch.js";

const require = createRequire(import.meta.url);
const {
  isValidEmail,
  sendBrevoEmail,
  sendTestBrevoEmail,
  getBrevoAccountQuota,
} = require("../../../functions/brevoEmailService.js");
const {
  maskEmail,
  createUnsubscribeToken,
  verifyUnsubscribeToken,
  isJobEligibleForEmail,
  matchesSubscriberPreferences,
  buildPreferenceSummary,
  selectJobsForSubscriber,
  hasVerifiableConsent,
  canReceiveDigestEmail,
  renderJobDigestEmail,
  runScheduledDigestCampaign,
  reconcilePendingUnsubscribes,
} = require("../../../functions/emailDigestEngine.js");
const {
  handleSendTestEmail,
  handlePublicUnsubscribe,
  handleBrevoWebhook,
} = require("../../../functions/emailEndpoints.js");

function createMockFirestore(initialCollections = {}) {
  const store = new Map();
  let autoId = 1;
  for (const [col, docs] of Object.entries(initialCollections)) {
    const m = new Map();
    for (const [id, data] of Object.entries(docs || {})) {
      m.set(id, { ...data });
    }
    store.set(col, m);
  }
  const getCol = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };
  const makeDocRef = (col, id) => ({
    id,
    path: `${col}/${id}`,
    async get() {
      const data = getCol(col).get(id);
      return { id, exists: Boolean(data), data: () => (data ? { ...data } : undefined) };
    },
    async set(data, opts = {}) {
      const prev = getCol(col).get(id) || {};
      getCol(col).set(id, opts.merge ? { ...prev, ...data } : { ...data });
    },
  });
  const makeQuery = (col, filters = [], lim = null) => ({
    where(field, op, val) {
      return makeQuery(col, [...filters, { field, op, val }], lim);
    },
    orderBy() {
      return makeQuery(col, filters, lim);
    },
    limit(n) {
      return makeQuery(col, filters, n);
    },
    async get() {
      let entries = Array.from(getCol(col).entries()).map(([id, data]) => ({
        id,
        ref: makeDocRef(col, id),
        data: () => ({ ...data }),
      }));
      for (const f of filters) {
        if (f.op === "==") entries = entries.filter((e) => e.data()[f.field] === f.val);
      }
      if (lim) entries = entries.slice(0, lim);
      return { docs: entries, size: entries.length, empty: entries.length === 0 };
    },
  });
  return {
    _store: store,
    collection(col) {
      return {
        doc: (id) => makeDocRef(col, id),
        add: async (data) => {
          const id = `auto_${autoId++}`;
          getCol(col).set(id, { ...data });
          return makeDocRef(col, id);
        },
        ...makeQuery(col),
      };
    },
    async runTransaction(fn) {
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, data, opts) => ref.set(data, opts),
      };
      return fn(tx);
    },
  };
}

function makeMockRes() {
  const out = { statusCode: 200, body: null, headers: {} };
  return {
    set(k, v) {
      out.headers[k] = v;
    },
    status(code) {
      out.statusCode = code;
      return {
        send(v) {
          out.body = v;
          return out;
        },
        json(v) {
          out.body = v;
          return out;
        },
      };
    },
    _out: out,
  };
}

describe("Brevo Email Service", () => {
  it("validates email addresses and rejects invalid inputs", async () => {
    assert.equal(isValidEmail("jobs@getjoblink.in"), true);
    assert.equal(isValidEmail("bad-email"), false);

    await assert.rejects(
      () =>
        sendBrevoEmail({
          apiKey: "test-key-only",
          senderEmail: "jobs@getjoblink.in",
          toEmail: "not-an-email",
          subject: "Test",
          textContent: "Hello",
        }),
      /invalid/i
    );
  });

  it("sends Phase 3 test email via Brevo API and handles 429 retry without leaking API key", async () => {
    let calls = 0;
    const fakeKey = "fake_unit_test_secret_key_do_not_leak";
    const res = await sendTestBrevoEmail({
      apiKey: fakeKey,
      senderEmail: "jobs@getjoblink.in",
      toEmail: "candidate@example.com",
      fetchImpl: async (url, opts) => {
        calls++;
        assert.equal(url, "https://api.brevo.com/v3/smtp/email");
        assert.equal(opts.headers["api-key"], fakeKey);
        const body = JSON.parse(opts.body);
        assert.equal(body.sender.name, "GetJobLink");
        assert.equal(body.sender.email, "jobs@getjoblink.in");
        assert.equal(body.subject, "GetJobLink Email Integration Test");
        assert.match(body.textContent, /successfully connected to Brevo/i);
        if (calls === 1) {
          return { ok: false, status: 429, headers: { get: () => "0" }, text: async () => "rate limit" };
        }
        return { ok: true, status: 201, text: async () => JSON.stringify({ messageId: "<msg-123@brevo>" }) };
      },
    });

    assert.equal(calls, 2);
    assert.equal(res.ok, true);
    assert.equal(res.deliveryState, "accepted_by_provider");
    assert.equal(res.messageId, "<msg-123@brevo>");

    // Quota check
    const quota = await getBrevoAccountQuota({
      apiKey: fakeKey,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ plan: [{ type: "free", creditsType: "sendLimit", credits: 299 }] }),
      }),
    });
    assert.equal(quota.ok, true);
    assert.equal(quota.creditsRemaining, 299);
  });
});

describe("Test Email Endpoint Security, Validation & Rate Limiting", () => {
  it("enforces admin auth (401/403), validates email (400), and rate-limits rapid sends (429)", async () => {
    const db = createMockFirestore();

    // Unauthenticated -> 401
    const res401 = makeMockRes();
    await handleSendTestEmail({
      req: { method: "POST", body: { recipientEmail: "a@b.com" } },
      res: res401,
      db,
      authenticateAdminFn: async (_req, res) => {
        res.status(401).json({ error: "Unauthorized" });
        return null;
      },
    });
    assert.equal(res401._out.statusCode, 401);

    // Invalid recipient -> 400
    const res400 = makeMockRes();
    await handleSendTestEmail({
      req: { method: "POST", body: { recipientEmail: "bad" } },
      res: res400,
      db,
      authenticateAdminFn: async () => ({ email: "sdivyanshu352@gmail.com" }),
    });
    assert.equal(res400._out.statusCode, 400);

    // Valid send -> 200, immediate second send -> 429 cooldown
    process.env.BREVO_API_KEY = "unit_test_key";
    process.env.BREVO_SENDER_EMAIL = "jobs@getjoblink.in";
    const mockFetch = async () => ({
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ messageId: "<test-1>" }),
    });

    const res200 = makeMockRes();
    await handleSendTestEmail({
      req: { method: "POST", body: { recipientEmail: "owner@example.com" } },
      res: res200,
      db,
      authenticateAdminFn: async () => ({ email: "sdivyanshu352@gmail.com" }),
      fetchImpl: mockFetch,
    });
    assert.equal(res200._out.statusCode, 200);
    assert.equal(res200._out.body.status, "accepted_by_provider");

    const res429 = makeMockRes();
    await handleSendTestEmail({
      req: { method: "POST", body: { recipientEmail: "owner@example.com" } },
      res: res429,
      db,
      authenticateAdminFn: async () => ({ email: "sdivyanshu352@gmail.com" }),
      fetchImpl: mockFetch,
    });
    assert.equal(res429._out.statusCode, 429);
    delete process.env.BREVO_API_KEY;
    delete process.env.BREVO_SENDER_EMAIL;
  });
});

describe("Unsubscribe Token Security, Job Matching & Duplicate-Send Prevention", () => {
  it("verifies HMAC unsubscribe tokens and updates subscriber & user state", async () => {
    const email = "user@example.com";
    const token = createUnsubscribeToken(email, "test-secret");
    process.env.EMAIL_UNSUBSCRIBE_SECRET = "test-secret";

    assert.equal(verifyUnsubscribeToken(email, token), true);
    assert.equal(verifyUnsubscribeToken(email, "tampered"), false);

    const db = createMockFirestore({
      newsletter_subscribers: {
        user_example_com: { email, active: true, frequency: "daily" },
      },
      users: {
        u1: { email, emailNotifications: true, dailyReminder: true },
      },
    });

    // Rejects invalid token
    const badRes = makeMockRes();
    await handlePublicUnsubscribe({
      req: { method: "POST", body: { email, token: "wrong" }, headers: {} },
      res: badRes,
      db,
    });
    assert.equal(badRes._out.statusCode, 403);

    // Accepts valid token
    const okRes = makeMockRes();
    await handlePublicUnsubscribe({
      req: { method: "POST", body: { email, token, mode: "all" }, headers: {} },
      res: okRes,
      db,
    });
    assert.equal(okRes._out.statusCode, 200);
    assert.equal(db._store.get("newsletter_subscribers").get("user_example_com").active, false);
    assert.equal(db._store.get("users").get("u1").emailNotifications, false);
    delete process.env.EMAIL_UNSUBSCRIBE_SECRET;
  });

  it("filters ineligible/duplicate jobs, prevents duplicate digest sends, and handles bounce webhooks", async () => {
    const now = Date.now();
    const jobs = [
      { id: "j1", title: "Backend Engineer", company: "Stripe", location: "Bengaluru", experience: "1 - 3 Years", url: "https://stripe.com/1", status: "active", createdAt: now - 1000 },
      { id: "j1_dup", title: "Backend Engineer", company: "Stripe", location: "Bengaluru", experience: "1 - 3 Years", url: "https://stripe.com/1", status: "active", createdAt: now - 2000 },
      { id: "j_exp", title: "Expired Role", company: "OldCo", url: "https://old.co/1", status: "expired", createdAt: now - 1000 },
      { id: "j_pend", title: "Pending Role", company: "NewCo", url: "https://new.co/1", status: "pending_approval", createdAt: now - 1000 },
    ];

    assert.equal(isJobEligibleForEmail(jobs[0], now), true);
    assert.equal(isJobEligibleForEmail(jobs[2], now), false);
    assert.equal(isJobEligibleForEmail(jobs[3], now), false);

    const matched = selectJobsForSubscriber({ rolePreference: "Backend", experienceLevel: "1 - 3 Years" }, jobs, { nowMs: now });
    assert.equal(matched.length, 1);
    assert.equal(matched[0].id, "j1");

    const rendered = renderJobDigestEmail({
      campaignType: "daily",
      jobs: matched,
      subscriberEmail: "dev@example.com",
      recipientName: "Dev",
    });
    assert.match(rendered.htmlContent, /utm_source=email&utm_medium=email&utm_campaign=daily_job_digest/);
    assert.equal(rendered.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");

    // Disabled by default -> skips cleanly
    const dbDisabled = createMockFirestore();
    const skipped = await runScheduledDigestCampaign({ db: dbDisabled, campaignType: "daily", nowMs: now });
    assert.equal(skipped.skipped, true);
    assert.equal(skipped.reason, "automation_disabled");

    // Enabled -> sends once, second run skips duplicate via idempotency key
    let sentCalls = 0;
    const db = createMockFirestore({
      email_settings: { automation: { enabled: true, dailyLimit: 10 } },
      newsletter_subscribers: {
        dev_example_com: { email: "dev@example.com", active: true, frequency: "daily", consentVerified: true },
        unsub_example_com: { email: "unsub@example.com", active: false, frequency: "daily" },
      },
      jobs: {
        j1: jobs[0],
        j_exp: jobs[2],
      },
    });
    const fakeFetch = async (url) => {
      if (url.includes("/account")) {
        return { ok: true, status: 200, json: async () => ({ plan: [{ creditsType: "sendLimit", credits: 250 }] }) };
      }
      sentCalls++;
      return { ok: true, status: 201, text: async () => JSON.stringify({ messageId: `<m_${sentCalls}>` }) };
    };

    const run1 = await runScheduledDigestCampaign({
      db,
      campaignType: "daily",
      apiKey: "unit_key",
      senderEmail: "jobs@getjoblink.in",
      fetchImpl: fakeFetch,
      nowMs: now,
    });
    assert.equal(run1.sent, 1);
    assert.equal(sentCalls, 1);

    const run2 = await runScheduledDigestCampaign({
      db,
      campaignType: "daily",
      apiKey: "unit_key",
      senderEmail: "jobs@getjoblink.in",
      fetchImpl: fakeFetch,
      nowMs: now,
    });
    assert.equal(run2.sent, 0);
    assert.equal(run2.duplicatesSkipped, 1);
    assert.equal(sentCalls, 1);

    // Webhook hard_bounce suppresses subscriber
    const whRes = makeMockRes();
    await handleBrevoWebhook({
      req: { method: "POST", headers: {}, body: { event: "hard_bounce", email: "dev@example.com", "message-id": "<m_1>" } },
      res: whRes,
      db,
    });
    assert.equal(whRes._out.statusCode, 200);
    assert.equal(db._store.get("newsletter_subscribers").get("dev_example_com").suppressed, true);
    assert.equal(
      canReceiveDigestEmail(db._store.get("newsletter_subscribers").get("dev_example_com")).allowed,
      false
    );

    // Expiring token, replay protection, verifiable consent, maskEmail, and dryRun
    const nowMs = Date.now();
    const exp = nowMs + 60_000;
    const jti = "nonce_abc123";
    const expToken = createUnsubscribeToken("dev@example.com", "sec_1", { exp, jti });
    assert.equal(verifyUnsubscribeToken("dev@example.com", expToken, "sec_1", { exp, jti, nowMs }), true);
    assert.equal(verifyUnsubscribeToken("dev@example.com", expToken, "sec_1", { exp: nowMs - 10, jti, nowMs }), false);
    assert.equal(maskEmail("divyanshu@getjoblink.in"), "d***u@getjoblink.in");

    assert.equal(hasVerifiableConsent({ email: "x@y.com" }), false);
    assert.equal(hasVerifiableConsent({ email: "x@y.com", consentVerified: true }), true);
    assert.equal(hasVerifiableConsent({ email: "x@y.com", source: "website_modal", createdAt: "2026-12-01" }), true);

    const dbReconcile = createMockFirestore({
      newsletter_subscribers: {
        sub1: {
          email: "dev@example.com",
          active: false,
          unsubscribeToken: expToken,
          unsubscribeTokenExp: exp,
          unsubscribeJti: jti,
        },
      },
      users: {
        u_dev: { email: "dev@example.com", emailNotifications: true, dailyReminder: true },
      },
    });
    const rec1 = await reconcilePendingUnsubscribes({ db: dbReconcile, unsubscribeSecret: "sec_1", nowMs });
    assert.equal(rec1.reconciled, 1);
    assert.equal(dbReconcile._store.get("users").get("u_dev").emailNotifications, false);
    assert.ok(dbReconcile._store.get("email_unsubscribe_used").get(jti));

    // Replay with same jti blocked
    await dbReconcile.collection("newsletter_subscribers").doc("sub2").set({
      email: "dev@example.com",
      active: false,
      unsubscribeToken: expToken,
      unsubscribeTokenExp: exp,
      unsubscribeJti: jti,
    });
    const rec2 = await reconcilePendingUnsubscribes({ db: dbReconcile, unsubscribeSecret: "sec_1", nowMs });
    assert.equal(rec2.replayedTokens, 1);

    // Dry run succeeds without sending even when automation is disabled
    const dryRes = await runScheduledDigestCampaign({
      db: createMockFirestore({
        newsletter_subscribers: {
          s1: { email: "ok@example.com", active: true, frequency: "daily", consentVerified: true },
        },
        jobs: { j1: jobs[0] },
      }),
      campaignType: "daily",
      dryRun: true,
      nowMs: now,
    });
    assert.equal(dryRes.dryRun, true);
    assert.equal(dryRes.wouldSend, 1);
  });

  it("matches subscribers strictly by their subscribed preferences, roles, skills, and alert frequencies", async () => {
    const now = Date.now();
    const backendJob = {
      id: "j_be",
      title: "Backend Developer",
      company: "Acme Cloud",
      domain: "Engineering",
      location: "Bengaluru",
      country: "India",
      experience: "1 - 3 Years",
      skills: "Node.js, PostgreSQL, AWS",
      url: "https://acme.example/be",
      status: "active",
      createdAt: new Date(now - 3600_000).toISOString(),
    };
    const dataJob = {
      id: "j_da",
      title: "Data Analyst",
      company: "MetricsCo",
      domain: "Data",
      location: "Hyderabad",
      country: "India",
      experience: "Fresher (0 - 1 Years)",
      skills: "SQL, Tableau, Python",
      url: "https://metricsco.example/da",
      status: "active",
      createdAt: new Date(now - 3600_000).toISOString(),
    };
    const remoteJob = {
      id: "j_rem",
      title: "Frontend Engineer (Remote)",
      company: "RemoteLabs",
      domain: "Engineering",
      location: "Remote",
      isRemote: true,
      experience: "Fresher (0 - 1 Years)",
      skills: "React, TypeScript",
      url: "https://remotelabs.example/fe",
      status: "active",
      createdAt: new Date(now - 3600_000).toISOString(),
    };

    // Broad "Software Engineer" modal preference matches general engineering roles without requiring literal "software"
    assert.equal(
      matchesSubscriberPreferences({ rolePreference: "Software Engineer", experienceLevel: "1 - 3 Years" }, backendJob),
      true
    );
    assert.equal(
      matchesSubscriberPreferences({ rolePreference: "Frontend Developer" }, dataJob),
      false
    );
    // Opting out of remote excludes remote jobs
    assert.equal(
      matchesSubscriberPreferences({ rolePreference: "Frontend Developer", includeRemote: false }, remoteJob),
      false
    );
    // Skills-based preference from Smart Alerts or Profile matches even when role string differs
    assert.equal(
      matchesSubscriberPreferences({ role: "SQL Specialist", skills: "SQL, Python", location: "India" }, dataJob),
      true
    );
    assert.ok(
      buildPreferenceSummary([
        { rolePreference: "Backend Developer", locationPreference: "Bengaluru", experienceLevel: "1 - 3 Years" },
      ]).includes("Backend Developer")
    );

    const db = createMockFirestore({
      email_settings: { automation: { enabled: true, dailyLimit: 280 } },
      newsletter_subscribers: {
        be_example_com: {
          email: "be@example.com",
          active: true,
          frequency: "daily",
          rolePreference: "Backend Developer",
          experienceLevel: "1 - 3 Years",
          consentVerified: true,
        },
        muted_example_com: {
          email: "muted@example.com",
          uid: "u_muted",
          active: true,
          frequency: "daily",
          consentVerified: true,
        },
        weekly_example_com: {
          email: "weekly@example.com",
          active: true,
          frequency: "weekly",
          rolePreference: "Data Analyst",
          consentVerified: true,
        },
      },
      users: {
        u_muted: { email: "muted@example.com", emailNotifications: true, dailyReminder: false },
        u_alert: { email: "alertonly@example.com", displayName: "Asha", emailNotifications: true },
      },
      jobs: {
        j_be: backendJob,
        j_da: dataJob,
        j_rem: remoteJob,
      },
    });

    // Attach collectionGroup("alerts") mock containing a Daily Smart Alert for alertonly@example.com
    db.collectionGroup = (name) => ({
      async get() {
        if (name !== "alerts") return { docs: [] };
        return {
          docs: [
            {
              id: "alert_1",
              ref: { parent: { parent: { id: "u_alert" } } },
              data: () => ({
                title: "React Remote Alerts",
                role: "Frontend Developer",
                skills: "React, TypeScript",
                isRemoteOnly: true,
                frequency: "Daily",
                active: true,
              }),
            },
          ],
        };
      },
    });

    const deliveries = [];
    const fakeFetch = async (url, opts) => {
      if (url.endsWith("/account")) {
        return { ok: true, status: 200, json: async () => ({ email: "jobs@getjoblink.in", plan: [{ type: "free", creditsType: "sendLimit", credits: 300 }] }) };
      }
      const payload = JSON.parse(opts.body);
      deliveries.push(payload);
      return { ok: true, status: 201, text: async () => JSON.stringify({ messageId: `<m_${deliveries.length}>` }) };
    };

    const res = await runScheduledDigestCampaign({
      db,
      campaignType: "daily",
      apiKey: "unit_key",
      senderEmail: "jobs@getjoblink.in",
      fetchImpl: fakeFetch,
      nowMs: now,
    });

    assert.equal(res.sent, 2); // be@example.com + alertonly@example.com (muted skipped, weekly skipped)
    const beDelivery = deliveries.find((d) => d.to[0].email === "be@example.com");
    const alertDelivery = deliveries.find((d) => d.to[0].email === "alertonly@example.com");
    assert.ok(beDelivery.htmlContent.includes("Backend Developer"));
    assert.equal(beDelivery.htmlContent.includes("Data Analyst"), false);
    assert.ok(beDelivery.htmlContent.includes("Matched for your preferences:"));
    assert.ok(alertDelivery.htmlContent.includes("Frontend Engineer (Remote)"));
    assert.equal(alertDelivery.htmlContent.includes("Backend Developer"), false);
  });

  it("validates recipient email and dispatches GitHub Actions test workflow cleanly", async () => {
    assert.equal(isValidRecipientEmail("other@gmail.com"), true);
    assert.equal(isValidRecipientEmail("invalid-email"), false);

    await assert.rejects(
      () => dispatchEmailTestWorkflow({ token: "", mode: "send-test-email", recipientEmail: "other@gmail.com" }),
      /token is required/i
    );
    await assert.rejects(
      () => dispatchEmailTestWorkflow({ token: "pat_123", mode: "send-test-email", recipientEmail: "bad" }),
      /valid recipient email/i
    );

    let capturedUrl = "";
    let capturedOpts = null;
    const res = await dispatchEmailTestWorkflow({
      token: "pat_test_scope",
      mode: "send-test-digest",
      recipientEmail: "Friend@Example.com",
      campaignType: "weekly",
      fetchImpl: async (url, opts) => {
        capturedUrl = url;
        capturedOpts = opts;
        return { ok: true, status: 204, text: async () => "" };
      },
    });

    assert.equal(res.ok, true);
    assert.equal(res.recipientEmail, "friend@example.com");
    assert.match(capturedUrl, /actions\/workflows\/email-test-preview\.yml\/dispatches$/);
    assert.equal(capturedOpts.headers.Authorization, "Bearer pat_test_scope");
    const sentBody = JSON.parse(capturedOpts.body);
    assert.deepEqual(sentBody.inputs, {
      mode: "send-test-digest",
      recipient_email: "friend@example.com",
      campaign_type: "weekly",
    });

    await assert.rejects(
      () =>
        dispatchEmailTestWorkflow({
          token: "bad_pat",
          mode: "send-test-email",
          recipientEmail: "a@b.com",
          fetchImpl: async () => ({ ok: false, status: 403, text: async () => '{"message":"Forbidden"}' }),
        }),
      /GitHub authentication failed \(403\)/
    );

    // Digest campaign workflow dispatch (Daily & Weekly)
    assert.match(getDigestWorkflowUrl("daily"), /daily-job-digest\.yml$/);
    assert.match(getDigestWorkflowUrl("weekly"), /weekly-job-digest\.yml$/);

    let campaignUrl = "";
    let campaignBody = null;
    const campaignRes = await dispatchDigestCampaignWorkflow({
      token: "pat_campaign",
      campaignType: "weekly",
      dryRun: true,
      fetchImpl: async (url, opts) => {
        campaignUrl = url;
        campaignBody = JSON.parse(opts.body);
        return { ok: true, status: 204, text: async () => "" };
      },
    });
    assert.equal(campaignRes.ok, true);
    assert.equal(campaignRes.campaignType, "weekly");
    assert.equal(campaignRes.dryRun, true);
    assert.match(campaignUrl, /actions\/workflows\/weekly-job-digest\.yml\/dispatches$/);
    assert.deepEqual(campaignBody.inputs, { dry_run: true });

    await assert.rejects(
      () =>
        dispatchDigestCampaignWorkflow({
          token: "Bearer   pat_with_whitespace\n",
          campaignType: "daily",
          fetchImpl: async (_url, opts) => {
            assert.equal(opts.headers.Authorization, "Bearer pat_with_whitespace");
            throw new TypeError("Failed to fetch");
          },
        }),
      /Browser blocked or could not reach api\.github\.com/
    );
  });
});
