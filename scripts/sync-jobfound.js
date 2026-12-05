import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const admin = require(path.join(ROOT_DIR, "functions", "node_modules", "firebase-admin"));
const { runJobfoundFetch } = require(path.join(ROOT_DIR, "functions", "jobfoundFetcher.js"));

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  }
  const candidatePaths = [
    path.join(ROOT_DIR, "functions", "firebase-admin-key.json"),
    path.join(ROOT_DIR, "service-account.json"),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, "utf-8"));
    }
  }
  return null;
}

async function main() {
  const sa = loadServiceAccount();
  if (!admin.apps.length) {
    if (sa) {
      admin.initializeApp({ credential: admin.credential.cert(sa) });
    } else {
      admin.initializeApp();
    }
  }

  const db = admin.firestore();
  const trigger = process.env.SYNC_TRIGGER || "manual_cli";
  const result = await runJobfoundFetch({ db, adminModule: admin, trigger });
  console.log("Jobfound Sync Result:", JSON.stringify({
    skipped: result.skipped,
    reason: result.reason || null,
    status: result.status,
    totalFetched: result.totalFetched,
    newlyDiscovered: result.newlyDiscovered,
    duplicatesSkipped: result.duplicatesSkipped,
    invalidRejected: result.invalidRejected,
    pendingApproval: result.pendingApproval,
    published: result.published,
    errorDetails: result.errorDetails,
  }, null, 2));

  if (result.status === "error") {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("sync-jobfound failed:", err);
  process.exit(1);
});
