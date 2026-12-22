import { doc, setDoc, addDoc, collection, increment } from "firebase/firestore";
import { db } from "../firebase.js";
import { isAdminEmail } from "../config/adminConfig.js";

// Mapping of route patterns to canonical feature metadata
export const PAGE_REGISTRY = [
  { key: "for-you", match: (p) => p === "/for-you", name: "Personalized For You Feed", category: "Core Discovery", icon: "Sparkles" },
  { key: "career-companion", match: (p) => p === "/career-companion", name: "Career Companion", category: "Career Tools", icon: "Compass" },
  { key: "resume", match: (p) => p === "/resume", name: "Resume Builder", category: "Career Tools", icon: "FileText" },
  { key: "ats-checker", match: (p) => p === "/ats-checker", name: "ATS Score Evaluator", category: "Career Tools", icon: "CheckCircle2" },
  { key: "passport", match: (p) => p.startsWith("/passport"), name: "Job Seeker Passport", category: "Identity", icon: "QrCode" },
  { key: "opportunity-map", match: (p) => p === "/opportunity-map", name: "Opportunity Map", category: "Exploration", icon: "Map" },
  { key: "hiring-radar", match: (p) => p.startsWith("/hiring-radar"), name: "Hiring Signal Radar", category: "Market Intelligence", icon: "Radio" },
  { key: "hiring-leaderboard", match: (p) => p === "/hiring-leaderboard", name: "Hiring Wave Leaderboard", category: "Market Intelligence", icon: "Trophy" },
  { key: "job-drops", match: (p) => p === "/job-drops" || p === "/daily-jobs", name: "Daily Job Drops", category: "Curated Drops", icon: "Zap" },
  { key: "collections", match: (p) => p.startsWith("/collections"), name: "Job Bundles & Collections", category: "Curated Drops", icon: "Package" },
  { key: "opportunity-forecast", match: (p) => p === "/opportunity-forecast", name: "Opportunity Forecast", category: "Market Intelligence", icon: "TrendingUp" },
  { key: "companies", match: (p) => p.startsWith("/companies"), name: "Company Intelligence Directory", category: "Intelligence", icon: "Building2" },
  { key: "community", match: (p) => p.startsWith("/community"), name: "Anonymous Job Seekers' Lounge", category: "Community", icon: "Users" },
  { key: "project-proof", match: (p) => p === "/project-proof", name: "Project Proof Portfolio", category: "Career Tools", icon: "FolderGit2" },
  { key: "missions", match: (p) => p === "/missions", name: "Career Missions & Streaks", category: "Career Tools", icon: "Swords" },
  { key: "skill-dna", match: (p) => p === "/skill-dna", name: "Skill DNA Visualizer", category: "Career Tools", icon: "Dna" },
  { key: "opportunity-unlocker", match: (p) => p === "/opportunity-unlocker", name: "Hidden Opportunity Unlocker", category: "Career Tools", icon: "Key" },
  { key: "alerts", match: (p) => p === "/alerts", name: "Smart Job Alerts", category: "Workflow", icon: "Bell" },
  { key: "jobs-india", match: (p) => p === "/" || p === "/jobs/india", name: "Tech Jobs (India)", category: "Job Listings", icon: "Briefcase" },
  { key: "jobs-world", match: (p) => p === "/jobs/world", name: "Global Tech Jobs", category: "Job Listings", icon: "Globe" },
  { key: "jobs-remote", match: (p) => p === "/jobs/remote", name: "Remote Tech Jobs", category: "Job Listings", icon: "Laptop" },
  { key: "jobs-category", match: (p) => p.startsWith("/jobs/"), name: "Category Tech Jobs", category: "Job Listings", icon: "Layers" },
  { key: "job-detail", match: (p) => p.startsWith("/job/"), name: "Job Details View", category: "Job Listings", icon: "ExternalLink" },
  { key: "profile", match: (p) => p === "/profile", name: "User Account & Profile", category: "User Account", icon: "User" },
  { key: "about", match: (p) => p === "/about", name: "About Us", category: "General", icon: "Info" },
  { key: "contact", match: (p) => p === "/contact", name: "Contact & Support", category: "General", icon: "Mail" },
];

/**
 * Returns metadata for any pathname in the app
 */
export function getPageMeta(pathname = "/") {
  const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const found = PAGE_REGISTRY.find((entry) => entry.match(cleanPath));
  if (found) {
    return {
      key: found.key,
      name: found.name,
      category: found.category,
      path: cleanPath,
      icon: found.icon,
    };
  }

  // Fallback for custom or unrecognized routes
  const slug = cleanPath.replace(/^\//, "").replace(/\//g, "-") || "home";
  return {
    key: slug,
    name: slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " "),
    category: "General",
    path: cleanPath,
    icon: "Globe",
  };
}

// In-memory debounce state to prevent duplicate writes during quick rerenders
let lastTrackedKey = null;
let lastTrackedTime = 0;
const DEBOUNCE_MS = 3000;

/**
 * Records page usage in Firestore:
 * 1. Inside `users/{uid}` in a `pageUsage` map if authenticated
 * 2. In `site_page_analytics/{key}` aggregate counter
 * 3. In `user_page_views` collection for live audit stream
 */
export async function recordPageUsage({ pathname, currentUser }) {
  if (typeof window === "undefined") return;

  // Skip tracking entirely for admin accounts — admin navigation must never pollute user analytics
  if (currentUser?.email && isAdminEmail(currentUser.email)) {
    return;
  }

  const meta = getPageMeta(pathname);
  const now = Date.now();

  // Debounce duplicate hits to same page in rapid succession
  if (lastTrackedKey === `${currentUser?.uid || "guest"}_${meta.key}` && now - lastTrackedTime < DEBOUNCE_MS) {
    return;
  }
  lastTrackedKey = `${currentUser?.uid || "guest"}_${meta.key}`;
  lastTrackedTime = now;

  try {
    // 1. If user is authenticated, update their individual profile with their email
    if (currentUser && currentUser.uid) {
      const userDocRef = doc(db, "users", currentUser.uid);
      const email = currentUser.email || "";
      const displayName = currentUser.displayName || email.split("@")[0] || "User";

      await setDoc(
        userDocRef,
        {
          uid: currentUser.uid,
          email,
          displayName,
          photoURL: currentUser.photoURL || "",
          lastActiveAt: now,
          lastActivePage: meta.path,
          lastActivePageName: meta.name,
          pageUsage: {
            [meta.key]: {
              key: meta.key,
              name: meta.name,
              category: meta.category,
              path: meta.path,
              count: increment(1),
              lastVisitedAt: now,
            },
          },
        },
        { merge: true }
      );
    }

    // 2. Increment aggregate page analytics
    const pageStatRef = doc(db, "site_page_analytics", meta.key);
    await setDoc(
      pageStatRef,
      {
        key: meta.key,
        name: meta.name,
        category: meta.category,
        path: meta.path,
        totalViews: increment(1),
        lastVisitedAt: now,
      },
      { merge: true }
    );

    // 3. Write lightweight audit event in user_page_views (capped for live monitoring)
    const viewsCol = collection(db, "user_page_views");
    await addDoc(viewsCol, {
      uid: currentUser ? currentUser.uid : "guest",
      email: currentUser?.email || "Guest Visitor",
      displayName: currentUser?.displayName || (currentUser ? currentUser.email?.split("@")[0] : "Guest"),
      pageKey: meta.key,
      pageName: meta.name,
      path: meta.path,
      timestamp: now,
      isRegistered: Boolean(currentUser),
    });
  } catch (err) {
    // Fail silently in production so user experience is never degraded
    console.warn("Page usage tracking error (ignored):", err.message);
  }
}
