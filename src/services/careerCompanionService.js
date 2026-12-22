import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import {
  buildApplicationTrackerRecord,
  hasDuplicateTrackerEntry,
} from "../utils/careerCompanionEngine";

/**
 * Loads all candidate Career Companion collections using bounded one-time reads
 * (avoids unnecessary real-time listeners on Spark quota).
 */
export async function loadCandidateCompanionData(uid) {
  if (!uid) {
    return {
      savedJobs: [],
      jobFitAnalyses: [],
      atsHistory: [],
      roadmapProgress: {},
      trackerEntries: [],
    };
  }

  const [savedSnap, fitSnap, atsSnap, roadmapSnap, trackerSnap] = await Promise.all([
    getDocs(query(collection(db, "users", uid, "savedJobs"), orderBy("savedAt", "desc"), limit(30))),
    getDocs(query(collection(db, "users", uid, "jobFitAnalyses"), orderBy("analyzedAt", "desc"), limit(25))),
    getDocs(query(collection(db, "users", uid, "atsHistory"), orderBy("evaluatedAt", "desc"), limit(20))),
    getDocs(collection(db, "users", uid, "skillRoadmaps")),
    getDocs(query(collection(db, "users", uid, "applicationTracker"), orderBy("updatedAt", "desc"), limit(100))),
  ]);

  const roadmapProgress = {};
  roadmapSnap.docs.forEach((d) => {
    roadmapProgress[d.id] = { id: d.id, ...d.data() };
  });

  return {
    savedJobs: savedSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    jobFitAnalyses: fitSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    atsHistory: atsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    roadmapProgress,
    trackerEntries: trackerSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
}

export async function saveJobFitAnalysisRecord(uid, analysis) {
  if (!uid || !analysis) throw new Error("Sign in to save your JobFit analysis.");
  const docId = analysis.jobId ? `fit_${analysis.jobId}` : `fit_${Date.now()}`;
  const payload = {
    ...analysis,
    id: docId,
    userId: uid,
    savedAt: Date.now(),
  };
  await setDoc(doc(db, "users", uid, "jobFitAnalyses", docId), payload, { merge: true });
  return payload;
}

export async function saveSkillRoadmapStatus(uid, skillItem, status) {
  if (!uid || !skillItem?.id) throw new Error("Sign in to save learning progress.");
  const payload = {
    id: skillItem.id,
    skill: skillItem.skill,
    level: skillItem.level,
    status,
    updatedAt: Date.now(),
  };
  await setDoc(doc(db, "users", uid, "skillRoadmaps", skillItem.id), payload, { merge: true });
  return payload;
}

export async function fetchUserTrackerEntries(uid) {
  if (!uid) return [];
  const snap = await getDocs(
    query(collection(db, "users", uid, "applicationTracker"), orderBy("updatedAt", "desc"), limit(100))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function addJobToApplicationTracker(uid, input, existingEntries = null) {
  if (!uid) throw new Error("Sign in to track your applications.");
  const currentList = Array.isArray(existingEntries)
    ? existingEntries
    : await fetchUserTrackerEntries(uid);

  const record = buildApplicationTrackerRecord({ ...input, userId: uid });
  if (hasDuplicateTrackerEntry(currentList, record)) {
    return { duplicate: true, record: currentList.find((e) => e.id === record.id) || record };
  }

  await setDoc(doc(db, "users", uid, "applicationTracker", record.id), record, { merge: true });
  return { duplicate: false, record };
}

export async function updateApplicationTrackerEntry(uid, entryId, patch) {
  if (!uid || !entryId) throw new Error("Missing user or tracker item ID.");
  const updated = {
    ...patch,
    userId: uid,
    updatedAt: Date.now(),
  };
  await setDoc(doc(db, "users", uid, "applicationTracker", entryId), updated, { merge: true });
  return updated;
}

export async function deleteApplicationTrackerEntry(uid, entryId) {
  if (!uid || !entryId) throw new Error("Missing user or tracker item ID.");
  await deleteDoc(doc(db, "users", uid, "applicationTracker", entryId));
}
