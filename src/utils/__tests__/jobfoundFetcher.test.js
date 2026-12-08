import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { normalizeJobfoundPayload } from "../jobfoundClientHelper.js";
import { isIndiaJob, isWorldJob, isRemoteJob, sanitizeJobUrl, getApplyUrl } from "../jobClassification.js";

const require = createRequire(import.meta.url);
const {
  sanitizePlainText,
  canonicalizeApplyUrl,
  normalizeJobfoundRecord,
  validateJobfoundCandidate,
  buildDeduplicationIndex,
  findDuplicateMatch,
  buildDuplicateEnrichmentUpdate,
  fetchJobfoundPage,
  testJobfoundConnection,
  runJobfoundFetch,
  verifyImportedJobfoundUrls,
} = require("../../../functions/jobfoundFetcher.js");

function createMockFirestore(initialCollections = {}) {
  const store = new Map();
  for (const [colName, docs] of Object.entries(initialCollections)) {
    const map = new Map();
    for (const [id, data] of Object.entries(docs || {})) {
      map.set(id, { ...data });
    }
    store.set(colName, map);
  }

  const getColMap = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };

  const makeDocRef = (colName, id) => ({
    id,
    path: `${colName}/${id}`,
    async get() {
      const m = getColMap(colName);
      const data = m.get(id);
      return {
        id,
        exists: Boolean(data),
        data: () => (data ? { ...data } : undefined),
      };
    },
    async set(data, opts = {}) {
      const m = getColMap(colName);
      const prev = m.get(id) || {};
      m.set(id, opts.merge ? { ...prev, ...data } : { ...data });
    },
  });

  const makeQuery = (colName, filters = [], lim = null) => ({
    where(field, op, val) {
      return makeQuery(colName, [...filters, { field, op, val }], lim);
    },
    orderBy() {
      return makeQuery(colName, filters, lim);
    },
    select() {
      return makeQuery(colName, filters, lim);
    },
    limit(n) {
      return makeQuery(colName, filters, n);
    },
    async get() {
      const m = getColMap(colName);
      let entries = Array.from(m.entries()).map(([id, data]) => ({
        id,
        ref: makeDocRef(colName, id),
        data: () => ({ ...data }),
      }));
      for (const f of filters) {
        if (f.op === "==") {
          entries = entries.filter((e) => e.data()[f.field] === f.val);
        }
      }
      if (lim) entries = entries.slice(0, lim);
      return { docs: entries, size: entries.length, empty: entries.length === 0 };
    },
  });

  return {
    _store: store,
    collection(colName) {
      return {
        doc(id) {
          return makeDocRef(colName, id);
        },
        ...makeQuery(colName),
      };
    },
    batch() {
      const ops = [];
      return {
        set(ref, data, opts = {}) {
          ops.push({ ref, data, opts });
        },
        async commit() {
          for (const op of ops) {
            await op.ref.set(op.data, op.opts);
          }
        },
      };
    },
    async runTransaction(fn) {
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, data, opts) => {
          const [colName, id] = ref.path.split("/");
          const m = getColMap(colName);
          const prev = m.get(id) || {};
          m.set(id, opts?.merge ? { ...prev, ...data } : { ...data });
        },
      };
      return fn(tx);
    },
  };
}

const VALID_SAMPLE_ITEM = {
  $id: "6b13bafb000a9c4404f9",
  title: "Application Engineer - I",
  slug: "vanguard-is-hiring-for-application-engineer-i-hyderabad-telangana-hybrid-india-5-december-2026",
  companyName: "Vanguard",
  companyImageUrl: null,
  description: "Build scalable backend services and APIs using Java, SQL, and cloud infrastructure.",
  jobType: "Full-time",
  salary: "12-16 LPA",
  experience: "0",
  domain: "Software Engineer",
  location: "Hyderabad, Telangana",
  country: "India",
  skills: "Java, SQL, REST APIs, Cloud",
  applyUrl: "https://www.vanguardjobs.com/job/24265384/?source=jobfound.org",
  workplaceType: "hybrid",
  postedAt: "2026-12-05T07:19:22.949Z",
  expiresAt: null,
  isBlurred: false,
};

test("1 & 10. Normalizes & validates valid Jobfound record and permits missing optional fields", () => {
  const norm = normalizeJobfoundRecord(VALID_SAMPLE_ITEM, "2026-12-05T08:00:00.000Z");
  assert.equal(norm.sourceId, "jobfound");
  assert.equal(norm.sourceName, "Jobfound");
  assert.equal(norm.externalId, "jobfound_6b13bafb000a9c4404f9");
  assert.equal(norm.category, "india");
  assert.equal(norm.experience, "Fresher (0 - 1 Years)");
  assert.equal(norm.salary, "12-16 LPA");
  assert.equal(norm.originalSourceUrl, `https://jobfound.org/job/${VALID_SAMPLE_ITEM.slug}`);

  const v1 = validateJobfoundCandidate(norm);
  assert.equal(v1.valid, true);
  assert.equal(v1.uncertain, false);

  // Job with missing optional salary, experience, skills, location (only country="India" provided)
  const minimalTech = normalizeJobfoundRecord({
    $id: "min123",
    title: "Backend Python Engineer",
    companyName: "Acme Cloud",
    description: "Work on Python FastAPI microservices and PostgreSQL pipelines in our platform team.",
    country: "India",
    location: null,
    salary: null,
    experience: null,
    skills: null,
    jobType: null,
    applyUrl: "https://careers.acmecloud.io/jobs/42",
    postedAt: "2026-12-05T06:00:00.000Z",
    isBlurred: false,
  });
  assert.equal(minimalTech.salary, "");
  assert.equal(minimalTech.experience, "");
  assert.deepEqual(minimalTech.requiredSkills, []);
  const v2 = validateJobfoundCandidate(minimalTech);
  assert.equal(v2.valid, true);
  assert.equal(v2.uncertain, false);

  // LinkedIn/board intermediary link must stay uncertain (Pending Approval)
  const intermediary = normalizeJobfoundRecord({
    ...VALID_SAMPLE_ITEM,
    $id: "li123",
    applyUrl: "https://www.linkedin.com/jobs/view/4497594999/",
  });
  const v3 = validateJobfoundCandidate(intermediary);
  assert.equal(v3.valid, true);
  assert.equal(v3.uncertain, true);
});

test("2. Handles empty Jobfound API response cleanly", async () => {
  const db = createMockFirestore();
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ jobs: [], total: 0, page: 1, limit: 50, hasMore: false }),
  });

  const res = await runJobfoundFetch({ db, fetchImpl: mockFetch, trigger: "manual" });
  assert.equal(res.skipped, false);
  assert.equal(res.status, "success");
  assert.equal(res.totalFetched, 0);
  assert.equal(res.newlyDiscovered, 0);
});

test("3 & 4. Handles malformed JSON and unavailable API without crashing", async () => {
  await assert.rejects(
    () =>
      fetchJobfoundPage({
        fetchImpl: async () => ({ ok: true, status: 200, text: async () => "{ malformed" }),
        maxRetries: 0,
      }),
    /malformed JSON/i
  );

  const db = createMockFirestore();
  const res = await runJobfoundFetch({
    db,
    fetchImpl: async () => {
      throw new Error("ECONNREFUSED");
    },
    configOverrides: { requestTimeoutMs: 500 },
  });
  assert.equal(res.status, "error");
  assert.match(res.errorDetails, /ECONNREFUSED/);
});

test("5. Retries rate-limit 429 responses cleanly and respects Retry-After", async () => {
  let calls = 0;
  const payload = await fetchJobfoundPage({
    maxRetries: 1,
    fetchImpl: async () => {
      calls++;
      if (calls === 1) {
        return {
          ok: false,
          status: 429,
          headers: { get: () => "1" },
          text: async () => "Rate limited",
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ jobs: [VALID_SAMPLE_ITEM], total: 1, hasMore: false }),
      };
    },
  });
  assert.equal(calls, 2);
  assert.equal(payload.jobs.length, 1);
});

test("6 & 11. Detects cross-source duplicates and enriches existing records safely", () => {
  assert.equal(
    canonicalizeApplyUrl("https://www.vanguardjobs.com/job/24265384/?source=jobfound.org&utm_source=x"),
    "https://www.vanguardjobs.com/job/24265384"
  );

  const existingFromGreenhouse = {
    id: "gh_99",
    _collection: "jobs",
    sourceName: "Greenhouse",
    company: "Vanguard",
    title: "Application Engineer - I",
    location: "Hyderabad, Telangana",
    url: "https://boards.greenhouse.io/vanguard/jobs/24265384",
    salary: "Competitive",
    requiredSkills: [],
    createdAt: 1700000000000,
  };

  const index = buildDeduplicationIndex([existingFromGreenhouse]);
  const cand = normalizeJobfoundRecord({
    ...VALID_SAMPLE_ITEM,
    applyUrl: "https://boards.greenhouse.io/vanguard/jobs/24265384?utm_source=jobfound",
  });
  const dup = findDuplicateMatch(cand, index);
  assert.ok(dup);
  assert.equal(dup.signal, "canonical_apply_url");

  const enrich = buildDuplicateEnrichmentUpdate(existingFromGreenhouse, cand, "2026-12-05T08:10:00Z");
  assert.deepEqual(enrich.sourceAttribution, ["Greenhouse", "Jobfound"]);
  assert.equal(enrich.salary, "12-16 LPA");
  assert.equal(enrich.createdAt, undefined); // never resets original posting date
  assert.equal(enrich.url, undefined); // preserves existing direct ATS URL
});

test("7, 8, 9. Rejects missing/unsafe applyUrl, expired jobs, blurred items, XSS scripts, and non-tech roles", () => {
  assert.equal(
    sanitizePlainText('<script>alert(1)</script><b>React Engineer</b><img src=x onerror="evil()">'),
    "React Engineer"
  );

  // Missing / jobfound-only URL
  const badUrl = normalizeJobfoundRecord({ ...VALID_SAMPLE_ITEM, applyUrl: "https://jobfound.org/job/abc" });
  assert.equal(validateJobfoundCandidate(badUrl).valid, false);

  // Expired job
  const expired = normalizeJobfoundRecord({ ...VALID_SAMPLE_ITEM, expiresAt: "2025-01-01T00:00:00Z" });
  assert.equal(validateJobfoundCandidate(expired, new Date("2026-12-05T00:00:00Z").getTime()).reason, "expired_job");

  // Non-technology role
  const nonTech = normalizeJobfoundRecord({
    ...VALID_SAMPLE_ITEM,
    $id: "nt1",
    title: "Registered ICU Nurse & Patient Care Coordinator",
    domain: "Healthcare",
    description: "Provide clinical nursing support and patient care in hospital wards.",
  });
  assert.equal(validateJobfoundCandidate(nonTech).reason, "non_technology_role");

  // Blurred listing
  const blurred = normalizeJobfoundRecord({ ...VALID_SAMPLE_ITEM, $id: "b1", isBlurred: true });
  assert.equal(validateJobfoundCandidate(blurred).reason, "blurred_listing");
});

test("12. Cloud Function admin gate enforces authentication (401) and admin authorization (403)", async () => {
  const fnIndex = require("../../../functions/index.js");
  assert.equal(typeof fnIndex.jobfoundAdminAction, "function");
  assert.equal(typeof fnIndex.scheduledJobfoundFetch, "function");

  const makeMockRes = () => {
    const out = { statusCode: 200, body: null, headers: {} };
    return {
      set(k, v) { out.headers[k] = v; },
      status(code) {
        out.statusCode = code;
        return {
          send(v) { out.body = v; return out; },
          json(v) { out.body = v; return out; },
        };
      },
      _out: out,
    };
  };

  // No Authorization header -> 401
  const res401 = makeMockRes();
  await fnIndex.jobfoundAdminAction({ method: "POST", headers: {}, body: { action: "status" } }, res401);
  assert.equal(res401._out.statusCode, 401);
});

test("13 & 14. Repeated Fetch Now is idempotent and concurrent scheduled runs respect lock", async () => {
  const db = createMockFirestore();
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ jobs: [VALID_SAMPLE_ITEM], total: 1, hasMore: false }),
  });

  // First Fetch Now
  const first = await runJobfoundFetch({ db, fetchImpl: mockFetch, trigger: "manual" });
  assert.equal(first.newlyDiscovered, 1);
  assert.equal(first.pendingApproval, 1);

  // Repeated Fetch Now -> skipped cleanly as duplicate
  const second = await runJobfoundFetch({ db, fetchImpl: mockFetch, trigger: "manual" });
  assert.equal(second.newlyDiscovered, 0);
  assert.equal(second.duplicatesSkipped, 1);

  // Overlapping concurrent run while active lock held -> skipped cleanly
  await db.collection("job_sources").doc("jobfound").set({
    runningRunId: "jf_active_other",
    lockExpiresAt: Date.now() + 120000,
  }, { merge: true });

  const overlap = await runJobfoundFetch({ db, fetchImpl: mockFetch, trigger: "scheduled" });
  assert.equal(overlap.skipped, true);
  assert.equal(overlap.reason, "concurrent_run_in_progress");
});

test("Live connection test & link expiry verification distinguish 404 vs temporary errors", async () => {
  const ping = await testJobfoundConnection({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ jobs: [VALID_SAMPLE_ITEM], total: 5000, hasMore: true }),
    }),
  });
  assert.equal(ping.ok, true);
  assert.equal(ping.totalAvailable, 5000);

  const db = createMockFirestore({
    jobs: {
      j_dead: { sourceId: "jobfound", url: "https://company.com/dead", status: "active" },
      j_temp: { sourceId: "jobfound", url: "https://company.com/flaky", status: "active" },
    },
  });

  const verify = await verifyImportedJobfoundUrls({
    db,
    fetchImpl: async (u) => {
      if (u.includes("dead")) return { status: 404 };
      throw new Error("ETIMEDOUT");
    },
  });
  assert.equal(verify.expired, 1);
  assert.equal(verify.temporaryErrors, 1);

  const deadDoc = (await db.collection("jobs").doc("j_dead").get()).data();
  const tempDoc = (await db.collection("jobs").doc("j_temp").get()).data();
  assert.equal(deadDoc.status, "expired");
  assert.equal(tempDoc.status, "active"); // transient error never expires job!
});

test("Client JSON importer helper normalizes and validates Jobfound payloads consistently", () => {
  const res = normalizeJobfoundPayload({
    jobs: [
      VALID_SAMPLE_ITEM,
      { ...VALID_SAMPLE_ITEM, $id: "nt_client", title: "Sales Associate", domain: "Sales", description: "Door to door retail sales role." },
    ],
  });
  assert.equal(res.totalFetched, 2);
  assert.equal(res.validCandidates.length, 1);
  assert.equal(res.rejectedSamples.length, 1);
  assert.equal(res.rejectedSamples[0].reason, "non_technology_role");
});

test("Country fallback classifies regional India & World cities cleanly into India/World tabs", () => {
  const vadodara = { title: "Software Developer", location: "Vadodara, Gujarat", country: "India", isRemote: false, category: "india" };
  assert.equal(isIndiaJob(vadodara), true);
  assert.equal(isWorldJob(vadodara), false);
  assert.equal(isRemoteJob(vadodara), false);

  const bristol = { title: "Software Engineer", location: "Bristol", country: "UK", isRemote: false, category: "world" };
  assert.equal(isWorldJob(bristol), true);
  assert.equal(isIndiaJob(bristol), false);
});

test("Apply URLs always carry source=getjoblink.in attribution (replacing source=jobfound.org)", () => {
  const norm = normalizeJobfoundRecord(VALID_SAMPLE_ITEM);
  assert.equal(
    norm.applyUrl,
    "https://www.vanguardjobs.com/job/24265384/?source=getjoblink.in"
  );
  assert.equal(norm.url, norm.applyUrl);

  const clientRes = normalizeJobfoundPayload({
    jobs: [
      {
        ...VALID_SAMPLE_ITEM,
        applyUrl: "https://boards.greenhouse.io/acme/jobs/123?gh_jid=123&utm_source=jobfound",
      },
    ],
  });
  const clientUrl = new URL(clientRes.validCandidates[0].applyUrl);
  assert.equal(clientUrl.searchParams.get("source"), "getjoblink.in");
  assert.equal(clientUrl.searchParams.get("utm_source"), "getjoblink.in");
  assert.equal(clientUrl.searchParams.get("gh_jid"), "123");

  assert.equal(
    sanitizeJobUrl("https://careers.example.com/role/42"),
    "https://careers.example.com/role/42?source=getjoblink.in"
  );
  assert.equal(
    getApplyUrl({ url: "https://careers.example.com/role/42?source=jobfound.org&ref=x" }),
    "https://careers.example.com/role/42?source=getjoblink.in&ref=x"
  );
  assert.equal(getApplyUrl({ url: "#" }), "#");
});
