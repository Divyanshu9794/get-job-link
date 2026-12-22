import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { createCompanySlug, normalizeCompanyName } from "../utils/hiringRadarAnalytics";

const LOCAL_WATCHLIST_KEY = "gjl_followed_companies";
const LAST_SEEN_PREFIX = "gjl_watchlist_last_seen_";

export function buildCompanyFollowDocId(uid, companyName) {
  const slug = createCompanySlug(normalizeCompanyName(companyName || "")) || "company";
  return `${uid}_${slug}`;
}

export function readLocalWatchlist() {
  try {
    const raw = localStorage.getItem(LOCAL_WATCHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalWatchlist(companyNames = []) {
  try {
    const deduped = Array.from(
      new Set((companyNames || []).map((n) => String(n || "").trim()).filter(Boolean))
    );
    localStorage.setItem(LOCAL_WATCHLIST_KEY, JSON.stringify(deduped));
    return deduped;
  } catch {
    return companyNames;
  }
}

export function getWatchlistLastSeenAt(uid = "guest") {
  try {
    const val = localStorage.getItem(`${LAST_SEEN_PREFIX}${uid}`);
    const parsed = val ? Number(val) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

export function markWatchlistVisitedNow(uid = "guest") {
  const now = Date.now();
  try {
    localStorage.setItem(`${LAST_SEEN_PREFIX}${uid}`, String(now));
  } catch {
    // Ignore storage errors
  }
  return now;
}

/**
 * Fetches candidate's followed companies from `company_follows` (single query) and syncs local cache.
 */
export async function loadCompanyWatchlist(uid) {
  const localNames = readLocalWatchlist();
  if (!uid) {
    return {
      companies: localNames.map((name) => ({
        id: `local_${createCompanySlug(normalizeCompanyName(name))}`,
        companyName: name,
        companySlug: createCompanySlug(normalizeCompanyName(name)),
      })),
    };
  }

  const snap = await getDocs(
    query(collection(db, "company_follows"), where("userId", "==", uid))
  );

  const remoteItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const remoteNames = remoteItems.map((i) => i.companyName).filter(Boolean);
  writeLocalWatchlist(remoteNames);

  return {
    companies: remoteItems,
  };
}

/**
 * Follows a company in `company_follows/{uid}_{slug}` preventing duplicates.
 */
export async function followCompanyInWatchlist(uid, companyName, existingCompanies = []) {
  const cleanName = String(companyName || "").trim();
  if (!cleanName) throw new Error("Company name is required.");

  const slug = createCompanySlug(normalizeCompanyName(cleanName));
  const alreadyFollowed = (existingCompanies || []).some(
    (c) =>
      String(c.companySlug || "").toLowerCase() === slug ||
      String(c.companyName || c).toLowerCase() === cleanName.toLowerCase()
  );

  if (alreadyFollowed) {
    return { duplicate: true, item: { companyName: cleanName, companySlug: slug } };
  }

  const nextLocal = writeLocalWatchlist([...readLocalWatchlist(), cleanName]);
  if (!uid) {
    return {
      duplicate: false,
      localOnly: true,
      item: { id: `local_${slug}`, companyName: cleanName, companySlug: slug },
      names: nextLocal,
    };
  }

  const docId = buildCompanyFollowDocId(uid, cleanName);
  const payload = {
    id: docId,
    userId: uid,
    companyName: cleanName,
    companySlug: slug,
    followedAt: Date.now(),
  };

  // firestore.rules allows create (not update) for company_follows; duplicate check above avoids overwrite
  await setDoc(doc(db, "company_follows", docId), payload);
  return { duplicate: false, localOnly: false, item: payload, names: nextLocal };
}

/**
 * Unfollows a company from `company_follows` and updates local watchlist cache.
 */
export async function unfollowCompanyInWatchlist(uid, companyName) {
  const cleanName = String(companyName || "").trim();
  const slug = createCompanySlug(normalizeCompanyName(cleanName));
  const updatedLocal = writeLocalWatchlist(
    readLocalWatchlist().filter(
      (n) => n.toLowerCase() !== cleanName.toLowerCase() && createCompanySlug(normalizeCompanyName(n)) !== slug
    )
  );

  if (uid) {
    const docId = buildCompanyFollowDocId(uid, cleanName);
    await deleteDoc(doc(db, "company_follows", docId));
  }

  return { removed: cleanName, companySlug: slug, names: updatedLocal };
}
