import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { CAREER_GUIDES } from "../src/data/careerGuidesData.js";
import { SEO_CATEGORIES } from "../src/data/seoCategories.js";
import { isIndiaJob } from "../src/utils/jobClassification.js";
import { isJobExpired, resolveJobIsoDate, SITE_ORIGIN } from "../src/utils/seoHelpers.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_SITEMAP = path.join(ROOT_DIR, "public", "sitemap.xml");
const DIST_SITEMAP = path.join(ROOT_DIR, "dist", "sitemap.xml");

const FIRESTORE_PROJECT_ID = "get-job-link";
const SNAPSHOT_PATH = path.join(ROOT_DIR, "public", "data", "jobs-snapshot.json");
const DIST_SNAPSHOT_PATH = path.join(ROOT_DIR, "dist", "data", "jobs-snapshot.json");
const FIRESTORE_JOBS_ENDPOINT =
  `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/jobs` +
  `?pageSize=120`;

function unwrapFirestoreValue(val) {
  if (!val || typeof val !== "object") return val;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("timestampValue" in val) return val.timestampValue;
  if ("arrayValue" in val) {
    return (val.arrayValue?.values || []).map(unwrapFirestoreValue);
  }
  if ("mapValue" in val) {
    const obj = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields || {})) {
      obj[k] = unwrapFirestoreValue(v);
    }
    return obj;
  }
  return undefined;
}

export function unwrapFirestoreDoc(doc) {
  const id = doc.name?.split("/").pop();
  const data = { id };
  for (const [k, v] of Object.entries(doc.fields || {})) {
    data[k] = unwrapFirestoreValue(v);
  }
  return data;
}

async function fetchActiveLiveJobs() {
  if (process.env.SITEMAP_LIVE !== "1") {
    try {
      if (fs.existsSync(SNAPSHOT_PATH)) {
        const cached = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf-8"));
        if (Array.isArray(cached) && cached.length > 0) {
          return { fetched: true, jobs: cached.filter((j) => j.id && !isJobExpired(j)), fromSnapshot: true };
        }
      }
    } catch {
      // Ignore snapshot read error
    }
    return { fetched: false, jobs: [] };
  }
  try {
    const res = await fetch(FIRESTORE_JOBS_ENDPOINT, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = await res.json();
    const docs = payload.documents || [];
    const jobs = docs.map(unwrapFirestoreDoc).filter((j) => j.id && !isJobExpired(j));
    if (jobs.length > 0) {
      try {
        fs.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
        fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(jobs), "utf-8");
        if (fs.existsSync(path.join(ROOT_DIR, "dist"))) {
          fs.mkdirSync(path.dirname(DIST_SNAPSHOT_PATH), { recursive: true });
          fs.writeFileSync(DIST_SNAPSHOT_PATH, JSON.stringify(jobs), "utf-8");
        }
      } catch {
        // Ignore snapshot write error
      }
    }
    return { fetched: true, jobs };
  } catch (err) {
    try {
      if (fs.existsSync(SNAPSHOT_PATH)) {
        const cached = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf-8"));
        if (Array.isArray(cached) && cached.length > 0) {
          console.warn(`⚠️ Live Firestore job fetch skipped (${err.message}); falling back to cached snapshot.`);
          return { fetched: true, jobs: cached.filter((j) => j.id && !isJobExpired(j)), fromSnapshot: true };
        }
      }
    } catch {
      // Ignore snapshot read error
    }
    console.warn(`⚠️ Live Firestore job fetch skipped during sitemap build (${err.message}). Using verified static/guide/category URLs.`);
    return { fetched: false, jobs: [] };
  }
}

function escapeXml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSitemapXml(entries) {
  const seen = new Set();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    const loc = `${SITE_ORIGIN}${entry.path === "/" ? "/" : entry.path}`;
    if (seen.has(loc)) continue;
    seen.add(loc);

    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    if (entry.lastmod) {
      lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    }
    lines.push(`    <changefreq>${escapeXml(entry.changefreq || "weekly")}</changefreq>`);
    lines.push(`    <priority>${escapeXml(entry.priority || "0.7")}</priority>`);
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  return `${lines.join("\n")}\n`;
}

export async function generateSitemap() {
  const todayIso = new Date().toISOString().split("T")[0];
  const { fetched, jobs } = await fetchActiveLiveJobs();

  const urls = [
    // Core Job Feeds & High-Intent Discovery
    { path: "/", lastmod: todayIso, changefreq: "daily", priority: "1.0" },
    { path: "/jobs/india", lastmod: todayIso, changefreq: "daily", priority: "0.95" },
    { path: "/jobs/remote", lastmod: todayIso, changefreq: "daily", priority: "0.95" },
    { path: "/jobs/world", lastmod: todayIso, changefreq: "daily", priority: "0.85" },

    // Interactive Intelligence & Candidate Tools
    { path: "/salary-benchmark", lastmod: todayIso, changefreq: "weekly", priority: "0.9" },
    { path: "/career-guides", lastmod: todayIso, changefreq: "weekly", priority: "0.9" },
    { path: "/companies", lastmod: todayIso, changefreq: "daily", priority: "0.85" },
    { path: "/hiring-radar", lastmod: todayIso, changefreq: "daily", priority: "0.85" },
    { path: "/daily-jobs", lastmod: todayIso, changefreq: "daily", priority: "0.85" },
    { path: "/job-drops", lastmod: todayIso, changefreq: "daily", priority: "0.8" },
    { path: "/collections", lastmod: todayIso, changefreq: "weekly", priority: "0.8" },
    { path: "/opportunity-map", lastmod: todayIso, changefreq: "weekly", priority: "0.8" },
    { path: "/resume", lastmod: todayIso, changefreq: "monthly", priority: "0.8" },
    { path: "/ats-checker", lastmod: todayIso, changefreq: "monthly", priority: "0.8" },
    { path: "/typing-speed-test", lastmod: todayIso, changefreq: "monthly", priority: "0.7" },

    // Trust & Policy Pages
    { path: "/about", lastmod: todayIso, changefreq: "monthly", priority: "0.6" },
    { path: "/editorial-policy", lastmod: todayIso, changefreq: "monthly", priority: "0.6" },
    { path: "/contact", lastmod: todayIso, changefreq: "monthly", priority: "0.5" },
    { path: "/privacy", lastmod: todayIso, changefreq: "yearly", priority: "0.4" },
    { path: "/terms", lastmod: todayIso, changefreq: "yearly", priority: "0.4" },
    { path: "/disclaimer", lastmod: todayIso, changefreq: "yearly", priority: "0.4" },
  ];

  // Editorial Career Guides with accurate article lastmod dates
  CAREER_GUIDES.forEach((guide) => {
    urls.push({
      path: `/career-guides/${guide.slug}`,
      lastmod: guide.updatedDate || guide.publishedDate || todayIso,
      changefreq: "monthly",
      priority: "0.85",
    });
  });

  // Programmatic Category Pages (skip empty categories when live job dataset is available)
  Object.values(SEO_CATEGORIES).forEach((cat) => {
    if (fetched) {
      const count = jobs.filter((j) => cat.filterFn(j)).length;
      if (count === 0) return;
      urls.push({
        path: `/jobs/${cat.slug}`,
        lastmod: todayIso,
        changefreq: "daily",
        priority: "0.85",
      });

      const isCityOrRemote = ["remote-tech", "bengaluru", "hyderabad", "pune", "delhi-ncr"].includes(cat.slug);
      if (!isCityOrRemote) {
        const indiaCount = jobs.filter((j) => isIndiaJob(j) && cat.filterFn(j)).length;
        if (indiaCount > 0) {
          urls.push({
            path: `/jobs/india/${cat.slug}`,
            lastmod: todayIso,
            changefreq: "daily",
            priority: "0.8",
          });
        }
      }
    } else {
      urls.push({
        path: `/jobs/${cat.slug}`,
        lastmod: todayIso,
        changefreq: "daily",
        priority: "0.85",
      });
    }
  });

  // Active Individual Job Detail Pages (only non-expired postings with >= 40 words matching JobDetailPage indexability)
  if (fetched && jobs.length > 0) {
    jobs
      .filter((job) => {
        const words = String(job.jd || job.description || "").trim().split(/\s+/).filter(Boolean).length;
        return words >= 40;
      })
      .slice(0, 200)
      .forEach((job) => {
        urls.push({
          path: `/job/${job.id}`,
          lastmod: resolveJobIsoDate(job) || todayIso,
          changefreq: "daily",
          priority: "0.8",
        });
      });
  }

  const xml = buildSitemapXml(urls);
  fs.writeFileSync(PUBLIC_SITEMAP, xml, "utf-8");
  if (fs.existsSync(path.join(ROOT_DIR, "dist"))) {
    fs.writeFileSync(DIST_SITEMAP, xml, "utf-8");
  }

  console.log(`🗺️ Generated sitemap.xml with ${urls.length} URLs (live jobs synced: ${fetched ? jobs.length : "offline fallback"})`);
  return { totalUrls: urls.length, liveJobs: jobs.length, fetched };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  generateSitemap();
}
