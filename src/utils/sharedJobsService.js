/**
 * Shared High-Performance Active Jobs Cache Service
 * 
 * Eliminates redundant Firestore network calls across discovery pages:
 * (Hiring Radar, Companies Directory, Company Intelligence, Opportunity Map,
 * Opportunity Forecast, Hiring Leaderboard, Job Drops, Job Bundles, and Matching Jobs).
 * 
 * Provides:
 * 1. 0ms instant in-memory read on client-side route transitions
 * 2. Session-level persistence with a 4-minute fresh TTL
 * 3. Stale-while-revalidate capability so users never wait on a loading spinner
 * 4. In-flight request deduplication so simultaneous page components share a single fetch
 */

import { collection, query, orderBy, limit, getDocs } from "firebase/firestore";
import { db } from "../firebase";

const CACHE_KEY = "gjl_shared_active_jobs_v1";
const CACHE_TTL_MS = 4 * 60 * 1000; // 4 minutes

// In-memory module singleton (survives route transitions within the SPA session)
let inMemoryJobs = null;
let inMemoryTimestamp = 0;
let inflightPromise = null;

/**
 * Synchronously retrieves cached active jobs if available in memory or session storage.
 * Returns null if cache is absent.
 */
export function getCachedActiveJobsSync() {
  if (inMemoryJobs && inMemoryJobs.length > 0) {
    return inMemoryJobs;
  }
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.list) && parsed.list.length > 0) {
        inMemoryJobs = parsed.list;
        inMemoryTimestamp = parsed.timestamp || Date.now();
        return inMemoryJobs;
      }
    }
  } catch {
    // Ignore storage issues
  }
  return null;
}

/**
 * Asynchronously returns active jobs, reusing memory / session cache or fetching from Firestore.
 */
export async function fetchActiveJobsShared(limitCount = 350, forceRefresh = false) {
  const now = Date.now();

  // 1. Fresh in-memory cache hit
  if (!forceRefresh && inMemoryJobs && inMemoryJobs.length > 0 && now - inMemoryTimestamp < CACHE_TTL_MS) {
    return inMemoryJobs;
  }

  // 2. Fresh session cache hit
  if (!forceRefresh) {
    const sessionCached = getCachedActiveJobsSync();
    if (sessionCached && sessionCached.length > 0 && now - inMemoryTimestamp < CACHE_TTL_MS) {
      return sessionCached;
    }
  }

  // 3. Deduplicate simultaneous network requests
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
        try {
          sessionStorage.setItem(
            CACHE_KEY,
            JSON.stringify({ timestamp: inMemoryTimestamp, list: records })
          );
        } catch {
          // ignore session quota
        }
      }
      return records;
    } catch (err) {
      console.error("Shared jobs fetch error:", err);
      return inMemoryJobs || [];
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

/**
 * Clears the shared active jobs cache
 */
export function clearSharedJobsCache() {
  inMemoryJobs = null;
  inMemoryTimestamp = 0;
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}
