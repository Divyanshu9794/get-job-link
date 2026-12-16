/**
 * Shared High-Performance Active Jobs Cache Service
 *
 * Eliminates redundant Firestore network calls across discovery pages:
 * (Hiring Radar, Companies Directory, Company Intelligence, Opportunity Map,
 * Opportunity Forecast, Hiring Leaderboard, Job Drops, Job Bundles, SEO Categories, and Matching Jobs).
 *
 * Provides:
 * 1. 0ms instant in-memory read on client-side route transitions
 * 2. Persistent localStorage + sessionStorage caching (15-min fresh TTL, 24h stale fallback)
 *    to prevent exhausting Firestore Spark daily read quotas across reloads
 * 3. Static snapshot fallback (`/data/jobs-snapshot.json`) when Firestore quota is exhausted
 * 4. In-flight request deduplication so simultaneous page components share a single fetch
 */

import { collection, query, orderBy, limit, getDocs } from "firebase/firestore";
import { db } from "../firebase";

const CACHE_KEY = "gjl_shared_active_jobs_v2";
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes fresh cache
const STALE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours stale fallback on 429 quota exhaustion

let inMemoryJobs = null;
let inMemoryTimestamp = 0;
let inflightPromise = null;
let snapshotPromise = null;

function readStorageCache() {
  const now = Date.now();
  for (const storage of [typeof localStorage !== "undefined" ? localStorage : null, typeof sessionStorage !== "undefined" ? sessionStorage : null]) {
    if (!storage) continue;
    try {
      const raw = storage.getItem(CACHE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.list) && parsed.list.length > 0) {
        const ts = Number(parsed.timestamp) || now;
        if (now - ts < STALE_TTL_MS) {
          return { list: parsed.list, timestamp: ts };
        }
      }
    } catch {
      // Ignore storage quota or JSON parse issues
    }
  }
  return null;
}

function writeStorageCache(list, timestamp) {
  if (!Array.isArray(list) || list.length === 0) return;
  const payload = JSON.stringify({ timestamp, list: list.slice(0, 350) });
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem(CACHE_KEY, payload);
  } catch {
    // Ignore sessionStorage quota
  }
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CACHE_KEY, payload);
  } catch {
    // Ignore localStorage quota
  }
}

/**
 * Fetches static fallback jobs snapshot served from Firebase Hosting CDN (0 Firestore reads).
 */
export async function fetchStaticJobsSnapshot() {
  if (typeof window === "undefined" || typeof fetch !== "function") return [];
  if (snapshotPromise) return snapshotPromise;

  snapshotPromise = fetch("/data/jobs-snapshot.json", { cache: "default" })
    .then((res) => (res.ok ? res.json() : []))
    .then((data) => (Array.isArray(data) ? data : []))
    .catch(() => [])
    .finally(() => {
      snapshotPromise = null;
    });

  return snapshotPromise;
}

/**
 * Synchronously retrieves cached active jobs if available in memory or web storage.
 */
export function getCachedActiveJobsSync() {
  if (inMemoryJobs && inMemoryJobs.length > 0) {
    return inMemoryJobs;
  }
  const stored = readStorageCache();
  if (stored) {
    inMemoryJobs = stored.list;
    inMemoryTimestamp = stored.timestamp;
    return inMemoryJobs;
  }
  return null;
}

/**
 * Asynchronously returns active jobs, reusing memory / persistent cache or fetching from Firestore.
 * Falls back gracefully to stale cache or static snapshot if Firestore quota is exceeded.
 */
export async function fetchActiveJobsShared(limitCount = 350, forceRefresh = false) {
  const now = Date.now();

  if (!forceRefresh && inMemoryJobs && inMemoryJobs.length > 0 && now - inMemoryTimestamp < CACHE_TTL_MS) {
    return inMemoryJobs;
  }

  if (!forceRefresh) {
    const stored = readStorageCache();
    if (stored && now - stored.timestamp < CACHE_TTL_MS) {
      inMemoryJobs = stored.list;
      inMemoryTimestamp = stored.timestamp;
      return inMemoryJobs;
    }
  }

  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      let snap = null;
      try {
        const q = query(
          collection(db, "jobs"),
          orderBy("createdAt", "desc"),
          limit(limitCount)
        );
        snap = await getDocs(q);
      } catch {
        snap = await getDocs(query(collection(db, "jobs"), limit(limitCount)));
      }

      const records = snap?.docs?.map((d) => ({ id: d.id, ...d.data() })) || [];
      if (records.length > 0) {
        inMemoryJobs = records;
        inMemoryTimestamp = Date.now();
        writeStorageCache(records, inMemoryTimestamp);
        return records;
      }
    } catch (err) {
      console.warn("Shared jobs fetch error (using fallback cache/snapshot):", err?.message || err);
    } finally {
      inflightPromise = null;
    }

    const stale = getCachedActiveJobsSync();
    if (stale && stale.length > 0) {
      return stale;
    }

    const snapshot = await fetchStaticJobsSnapshot();
    if (snapshot.length > 0) {
      inMemoryJobs = snapshot;
      inMemoryTimestamp = Date.now();
    }
    return snapshot;
  })();

  return inflightPromise;
}

/**
 * Clears the shared active jobs cache and listing Page-1 caches
 */
export function clearSharedJobsCache() {
  inMemoryJobs = null;
  inMemoryTimestamp = 0;
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(CACHE_KEY);
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(CACHE_KEY);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith("gjl_listing_p1_")) {
          localStorage.removeItem(k);
        }
      }
    }
  } catch {
    // ignore
  }
}
