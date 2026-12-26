/**
 * Admin-Only Assisted Auto-Apply Playwright Worker (Human-in-the-Loop)
 *
 * Usage:
 *   npm i -D playwright && npx playwright install chromium
 *   node scripts/auto-apply-worker.mjs --uid=<ADMIN_UID> --limit=5
 *
 * Safety:
 * - Always runs in visible browser mode (headless: false).
 * - Fills Greenhouse, Lever, and Ashby forms using your resume-extracted profile.
 * - NEVER bypasses CAPTCHAs, login walls, or OTP challenges.
 * - Always pauses for human review before final Submit.
 */
import fs from "fs";
import path from "path";
import readline from "readline";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const admin = require(path.join(ROOT_DIR, "functions", "node_modules", "firebase-admin"));

function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (const t of argv) {
    if (!t.startsWith("--")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) out[t.slice(2)] = true;
    else out[t.slice(2, eq)] = t.slice(eq + 1);
  }
  return out;
}

function waitForEnter(promptText) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    rl.question(promptText, (ans) => {
      rl.close();
      resolve(ans.trim().toLowerCase());
    })
  );
}

function initDb() {
  const keyPath = path.join(ROOT_DIR, "functions", "service-account.json");
  if (!fs.existsSync(keyPath)) {
    throw new Error(`Missing service account file at ${keyPath}`);
  }
  if (!admin.apps.length) {
    const sa = JSON.parse(fs.readFileSync(keyPath, "utf-8"));
    admin.initializeApp({ credential: admin.credential.cert(sa) });
  }
  return admin.firestore();
}

async function tryFill(page, selectors, value) {
  if (!value) return false;
  for (const sel of selectors) {
    try {
      const loc = page.locator(sel).first();
      if ((await loc.count()) > 0 && (await loc.isVisible())) {
        await loc.fill(String(value));
        return true;
      }
    } catch {
      // try next selector
    }
  }
  return false;
}

async function main() {
  const args = parseArgs();
  const uid = String(args.uid || "").trim();
  const limit = Math.min(20, Math.max(1, Number(args.limit) || 5));

  if (!uid) {
    throw new Error("Pass --uid=<ADMIN_UID> to run the assisted auto-apply worker.");
  }

  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    throw new Error("Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  }

  const db = initDb();
  const profileSnap = await db.collection("users").doc(uid).collection("autoApplyProfile").doc("default").get();
  if (!profileSnap.exists) {
    throw new Error("No autoApplyProfile/default found. Open Admin → Auto-Apply Co-Pilot and save your profile first.");
  }
  const profile = profileSnap.data() || {};
  const queueSnap = await db
    .collection("users")
    .doc(uid)
    .collection("autoApplyQueue")
    .where("status", "==", "queued")
    .limit(limit)
    .get();

  if (queueSnap.empty) {
    console.log("No queued jobs found.");
    return;
  }

  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  for (const docSnap of queueSnap.docs) {
    const job = docSnap.data() || {};
    console.log(`\nOpening: ${job.company} — ${job.title}\nURL: ${job.applyUrl}`);
    await docSnap.ref.set({ status: "filling", attemptedAt: new Date().toISOString() }, { merge: true });

    try {
      await page.goto(job.applyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1500);

      const firstName = String(profile.fullName || "").split(/\s+/)[0] || "";
      const lastName = String(profile.fullName || "").split(/\s+/).slice(1).join(" ") || "";

      await tryFill(page, ['#first_name', 'input[name*="first" i]'], firstName);
      await tryFill(page, ['#last_name', 'input[name*="last" i]'], lastName);
      await tryFill(page, ['input[name="name" i]', 'input[autocomplete="name"]'], profile.fullName);
      await tryFill(page, ['input[type="email"]', '#email', 'input[name*="email" i]'], profile.email);
      await tryFill(page, ['input[type="tel"]', '#phone', 'input[name*="phone" i]'], profile.phone);
      await tryFill(page, ['input[name*="linkedin" i]', 'input[placeholder*="linkedin" i]'], profile.linkedinUrl);
      await tryFill(page, ['input[name*="github" i]', 'input[placeholder*="github" i]'], profile.githubUrl);
      await tryFill(page, ['input[name*="portfolio" i]', 'input[name*="website" i]'], profile.portfolioUrl);

      if (profile.resumePath && fs.existsSync(profile.resumePath)) {
        const fileInput = page.locator('input[type="file"]').first();
        if ((await fileInput.count()) > 0) {
          await fileInput.setInputFiles(profile.resumePath).catch(() => {});
          console.log(`Attached resume: ${profile.resumePath}`);
        }
      }

      const answer = await waitForEnter(
        "Review the form in Chrome and submit manually if ready.\nType: [s] submitted | [c] blocked_captcha | [l] blocked_login | [k] skipped: "
      );
      const statusMap = {
        s: "submitted",
        c: "blocked_captcha",
        l: "blocked_login",
        k: "skipped",
      };
      const nextStatus = statusMap[answer] || "needs_review";
      await docSnap.ref.set(
        {
          status: nextStatus,
          ...(nextStatus === "submitted" ? { submittedAt: new Date().toISOString() } : {}),
        },
        { merge: true }
      );
      console.log(`Updated status -> ${nextStatus}`);
    } catch (err) {
      await docSnap.ref.set({ status: "failed", lastError: String(err.message || err) }, { merge: true });
      console.error(`Failed for ${job.company}:`, err.message);
    }
  }

  await browser.close();
  console.log("Worker session complete.");
}

main().catch((err) => {
  console.error("auto-apply-worker error:", err.message || err);
  process.exit(1);
});
