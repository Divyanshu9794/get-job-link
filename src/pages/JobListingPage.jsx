import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import {
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  startAfter,
  onSnapshot,
  where,
} from "firebase/firestore";
import {
  Briefcase,
  Globe,
  MapPin,
  RotateCcw,
  AlertCircle,
  Share2,
  Copy,
  Check,
  FileText,
  Sparkles,
  QrCode,
  MessageSquare,
  Zap,
  ChevronRight,
  Flame,
  ShieldCheck,
  Layers,
  LogIn,
  BookOpen,
  TrendingUp,
  ArrowRight,
  Search,
} from "lucide-react";
import { lazy, Suspense } from "react";
import { CAREER_GUIDES } from "../data/careerGuidesData";
import { db } from "../firebase";
import { fetchStaticJobsSnapshot, getCachedActiveJobsSync } from "../utils/sharedJobsService";
import JobCard from "../components/JobCard";
import JobFilters from "../components/JobFilters";
import Pagination from "../components/Pagination";
import TrustBanner from "../components/TrustBanner";
import SEO from "../components/SEO";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LinkedInBatchShareModal from "../components/LinkedInBatchShareModal";
import NewsletterDigestModal from "../components/NewsletterDigestModal";
import HomepageSections from "../components/home/HomepageSections";

const CareerHero3D = lazy(() => import("../components/three/CareerHero3D"));
const DigitalCity3D = lazy(() => import("../components/three/DigitalCity3D"));
import MagneticButton from "../components/three/MagneticButton";
import { appendUtmParams, trackHomepageView, trackJobListView, trackSearchJobs, trackFilterJobs } from "../utils/gaAnalytics";
import {
  isIndiaJob,
  isWorldJob,
  isRemoteJob,
  matchesExperienceFilter,
  getJobTimestamp,
  formatDisplaySalary,
} from "../utils/jobClassification";
import { isJobExpired, buildBreadcrumbJsonLd } from "../utils/seoHelpers";

const PAGE_SIZE = 50;

// Estimated baseline counts based on GetJobLink production dataset
const BASELINE_TOTALS = {
  all: 776,
  india: 512,
  world: 264,
  remote: 98,
};

export default function JobListingPage() {
  const location = useLocation();
  const navigate = useNavigate();

  // Detect active category from route: /jobs/india, /jobs/world, /jobs/remote, or / (default india)
  const category = useMemo(() => {
    const path = location.pathname;
    if (path === "/jobs/world") return "world";
    if (path === "/jobs/remote") return "remote";
    return "india"; // default / or /jobs/india
  }, [location.pathname]);

  // URL search params sync
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);

  const [currentPage, setCurrentPage] = useState(() => {
    const p = parseInt(searchParams.get("page") || "1", 10);
    return isNaN(p) || p < 1 ? 1 : p;
  });

  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("q") || "");
  const [filters, setFilters] = useState(() => ({
    experience: searchParams.get("exp") || "",
    employmentType: searchParams.get("type") || "",
    workMode: searchParams.get("mode") || "",
    country: searchParams.get("country") || "",
    domain: searchParams.get("domain") || "",
    postedDate: searchParams.get("date") || "",
  }));

  // Firestore cursor and cache storage
  // Cache stores arrays of processed jobs by page number: { 1: [jobs], 2: [jobs] }
  const [pageCache, setPageCache] = useState({});
  const cursorsRef = useRef({ 1: null }); // { pageNumber: lastDocSnapshot }
  const fetchedPagesRef = useRef(new Set()); // Tracks pages genuinely verified fresh in this view
  const [retryTick, setRetryTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalCount, setTotalCount] = useState(BASELINE_TOTALS[category]);
  const [hasMore, setHasMore] = useState(true);

  const isHomePage = location.pathname === "/";

  // Auth context for personalized retention & admin tools
  const { currentUser, loginWithGoogle, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [digestModalOpen, setDigestModalOpen] = useState(false);
  const [quickCopied, setQuickCopied] = useState(false);
  const [selectedJobIds, setSelectedJobIds] = useState(new Set());
  const [customSelectCount, setCustomSelectCount] = useState("10");

  // Sync state to URL params without full page reload
  useEffect(() => {
    const params = new URLSearchParams();
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (searchTerm) params.set("q", searchTerm);
    if (filters.experience) params.set("exp", filters.experience);
    if (filters.employmentType) params.set("type", filters.employmentType);
    if (filters.workMode) params.set("mode", filters.workMode);
    if (filters.country) params.set("country", filters.country);
    if (filters.domain) params.set("domain", filters.domain);
    if (filters.postedDate) params.set("date", filters.postedDate);

    const newSearch = params.toString() ? `?${params.toString()}` : "";
    if (location.search !== newSearch) {
      navigate({ pathname: location.pathname, search: newSearch }, { replace: true });
    }
  }, [currentPage, searchTerm, filters, category, location.pathname, navigate, location.search]);

  // When category changes, reset cache and cursors and page to 1
  useEffect(() => {
    setPageCache({});
    cursorsRef.current = { 1: null };
    fetchedPagesRef.current.clear();
    setCurrentPage(1);
    setTotalCount(BASELINE_TOTALS[category] || 776);
  }, [category]);

  // Track homepage & category list views cleanly after results settle
  const lastTrackedListRef = useRef("");

  // When search or filters change, reset to page 1 and clear cache
  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
    setCurrentPage(1);
    setPageCache({});
    cursorsRef.current = { 1: null };
    fetchedPagesRef.current.clear();
  };

  const handleSearchChange = (term) => {
    setSearchTerm(term);
    setCurrentPage(1);
    setPageCache({});
    cursorsRef.current = { 1: null };
    fetchedPagesRef.current.clear();
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setFilters({
      experience: "",
      employmentType: "",
      workMode: "",
      country: "",
      domain: "",
      postedDate: "",
    });
    setCurrentPage(1);
    setPageCache({});
    cursorsRef.current = { 1: null };
    fetchedPagesRef.current.clear();
  };

  // Helper filter matching
  const matchJob = useCallback((job) => {
    // Exclude expired or closed jobs from public feed
    if (isJobExpired(job)) return false;

    // 1. Category check
    if (category === "india" && !isIndiaJob(job)) return false;
    if (category === "world" && !isWorldJob(job)) return false;
    if (category === "remote" && !isRemoteJob(job)) return false;

    // 2. Search term
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const inTitle = job.title?.toLowerCase().includes(q);
      const inCompany = job.company?.toLowerCase().includes(q);
      const inLocation = job.location?.toLowerCase().includes(q);
      const inSkills = Array.isArray(job.skills)
        ? job.skills.some((s) => String(s || "").toLowerCase().includes(q))
        : typeof job.skills === "string" && job.skills.toLowerCase().includes(q);
      const inDesc = (job.jd || job.description || "").toLowerCase().includes(q);

      if (!inTitle && !inCompany && !inLocation && !inSkills && !inDesc) {
        return false;
      }
    }

    // 3. Experience filter
    if (filters.experience) {
      if (!matchesExperienceFilter(job.experience, filters.experience)) {
        return false;
      }
    }

    // 4. Job Type
    if (filters.employmentType) {
      const type = (job.jobType || "").toLowerCase().replace("-", " ").trim();
      const targetType = filters.employmentType.toLowerCase().replace("-", " ").trim();
      if (!type.includes(targetType)) {
        return false;
      }
    }

    // 5. Work mode
    if (filters.workMode) {
      const isRem = isRemoteJob(job);
      const loc = (job.location || "").toLowerCase();
      if (filters.workMode === "remote" && !isRem) return false;
      if (filters.workMode === "onsite" && isRem) return false;
      if (filters.workMode === "hybrid" && !loc.includes("hybrid") && !String(job.title).toLowerCase().includes("hybrid")) return false;
    }

    // 6. Country
    if (filters.country) {
      const loc = (job.location || "").toLowerCase();
      const c = filters.country.toLowerCase();
      if (c === "india") {
        if (!isIndiaJob(job)) return false;
      } else {
        if (!loc.includes(c)) return false;
      }
    }

    // 7. Domain
    if (filters.domain) {
      const dom = (job.domain || "Engineering").toLowerCase();
      if (!dom.includes(filters.domain.toLowerCase())) {
        return false;
      }
    }

    // 8. Posted Date
    if (filters.postedDate) {
      const timeMs = getJobTimestamp(job);
      if (timeMs) {
        const diffMs = Date.now() - timeMs;
        const diffHours = diffMs / (1000 * 60 * 60);
        if (filters.postedDate === "24h" && diffHours > 24) return false;
        if (filters.postedDate === "7d" && diffHours > 24 * 7) return false;
        if (filters.postedDate === "30d" && diffHours > 24 * 30) return false;
      }
    }

    return true;
  }, [category, searchTerm, filters]);

  // Fetch page data with Firestore cursor + quota-resilient caching & static fallback
  useEffect(() => {
    let isMounted = true;
    const isUnfilteredPage1 =
      currentPage === 1 &&
      !searchTerm.trim() &&
      !filters.experience &&
      !filters.employmentType &&
      !filters.country &&
      !filters.domain &&
      !filters.workMode &&
      !filters.postedDate;
    const storageCacheKey = `gjl_listing_p1_${category}_v2`;
    const fetchKey = `${category}|${searchTerm}|${JSON.stringify(filters)}|${currentPage}`;

    async function loadPageJobs() {
      // Skip only if this exact page+filter combination was already freshly resolved
      if (fetchedPagesRef.current.has(fetchKey)) {
        setLoading(false);
        return;
      }

      let usedCachedInitial = false;
      if (isUnfilteredPage1 && typeof localStorage !== "undefined") {
        try {
          const raw = localStorage.getItem(storageCacheKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.jobs) && parsed.jobs.length > 0) {
              setPageCache((prev) => ({ ...prev, 1: parsed.jobs }));
              setHasMore(Boolean(parsed.hasMore));
              setLoading(false);
              usedCachedInitial = true;
              // Skip network query only if refreshed within the last 60 seconds
              if (Date.now() - (parsed.ts || 0) < 60 * 1000) {
                fetchedPagesRef.current.add(fetchKey);
                return;
              }
            }
          }
        } catch {
          // Ignore storage read issues
        }
      }

      if (!usedCachedInitial) {
        setLoading(true);
      }
      setError(null);

      try {
        let cursorDoc = cursorsRef.current[currentPage] || null;
        let collected = [];
        let lastDocSnapshot = cursorDoc;
        let hitEnd = false;
        let attempts = 0;
        const maxAttempts = 6; // Balanced scan depth without burning Spark daily reads

        const BATCH_SIZE = 100;

        while (collected.length < PAGE_SIZE && !hitEnd && attempts < maxAttempts) {
          attempts++;

          let q = query(
            collection(db, "jobs"),
            where("createdAt", ">=", 0),
            orderBy("createdAt", "desc"),
            limit(BATCH_SIZE)
          );

          if (lastDocSnapshot) {
            q = query(
              collection(db, "jobs"),
              where("createdAt", ">=", 0),
              orderBy("createdAt", "desc"),
              startAfter(lastDocSnapshot),
              limit(BATCH_SIZE)
            );
          }

          const snapshot = await getDocs(q);

          if (!isMounted) return;

          if (snapshot.empty) {
            hitEnd = true;
            break;
          }

          lastDocSnapshot = snapshot.docs[snapshot.docs.length - 1];

          for (const docSnap of snapshot.docs) {
            const data = { id: docSnap.id, ...docSnap.data() };
            if (matchJob(data)) {
              collected.push(data);
              if (collected.length >= PAGE_SIZE) {
                // save cursor for next page
                cursorsRef.current[currentPage + 1] = docSnap;
                break;
              }
            }
          }

          if (snapshot.docs.length < BATCH_SIZE) {
            hitEnd = true;
          }
        }

        // Strictly sort collected jobs newest first so newest added is always on top
        collected.sort((a, b) => (getJobTimestamp(b) || 0) - (getJobTimestamp(a) || 0));

        if (isMounted) {
          fetchedPagesRef.current.add(fetchKey);
          setPageCache((prev) => ({ ...prev, [currentPage]: collected }));
          const nextHasMore = !(hitEnd && collected.length < PAGE_SIZE);
          setHasMore(nextHasMore);
          if (!nextHasMore) {
            setTotalCount((currentPage - 1) * PAGE_SIZE + collected.length);
          }
          if (isUnfilteredPage1 && collected.length > 0 && typeof localStorage !== "undefined") {
            try {
              localStorage.setItem(storageCacheKey, JSON.stringify({ ts: Date.now(), jobs: collected, hasMore: nextHasMore }));
            } catch {
              // Ignore storage quota issues
            }
          }
        }
      } catch (err) {
        console.error("Error loading jobs from Firestore:", err);
        if (!isMounted) return;

        // Graceful fallback on Firestore quota exhaustion / transient outage:
        // 1. Stale category cache -> 2. Shared active cache -> 3. Static CDN snapshot
        let fallbackJobs = [];
        if (isUnfilteredPage1 && typeof localStorage !== "undefined") {
          try {
            const staleRaw = localStorage.getItem(storageCacheKey);
            const staleParsed = staleRaw ? JSON.parse(staleRaw) : null;
            if (Array.isArray(staleParsed?.jobs) && staleParsed.jobs.length > 0) {
              fallbackJobs = staleParsed.jobs;
            }
          } catch {
            // Ignore
          }
        }
        if (fallbackJobs.length === 0) {
          const sharedCached = getCachedActiveJobsSync();
          if (sharedCached && sharedCached.length > 0) {
            fallbackJobs = sharedCached.filter(matchJob);
          }
        }
        if (fallbackJobs.length === 0) {
          const snapshotJobs = await fetchStaticJobsSnapshot();
          if (snapshotJobs.length > 0) {
            fallbackJobs = snapshotJobs.filter(matchJob);
          }
        }

        if (isMounted) {
          if (fallbackJobs.length > 0) {
            fallbackJobs.sort((a, b) => (getJobTimestamp(b) || 0) - (getJobTimestamp(a) || 0));
            const start = (currentPage - 1) * PAGE_SIZE;
            const sliced = fallbackJobs.slice(start, start + PAGE_SIZE);
            setPageCache((prev) => ({ ...prev, [currentPage]: sliced }));
            setHasMore(start + PAGE_SIZE < fallbackJobs.length);
          } else {
            setError("Unable to load jobs right now. Please refresh or try again.");
          }
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadPageJobs();

    return () => {
      isMounted = false;
    };
  }, [currentPage, matchJob, category, searchTerm, filters, retryTick]);

  // Real-time live synchronization for new job postings: updates feed automatically without page refresh
  useEffect(() => {
    let isMounted = true;
    let isInitialSnapshot = true;

    // Listen to the latest 40 jobs in real-time
    const liveQuery = query(
      collection(db, "jobs"),
      where("createdAt", ">=", 0),
      orderBy("createdAt", "desc"),
      limit(40)
    );

    const unsubscribe = onSnapshot(
      liveQuery,
      (snapshot) => {
        if (!isMounted) return;

        // Skip toast notifications on initial load, but still merge any newer docs into Page 1
        // so stale cached listings never hide today's newly published jobs
        if (isInitialSnapshot) {
          isInitialSnapshot = false;
          const initialDocs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() })).filter(matchJob);
          if (initialDocs.length > 0) {
            setPageCache((prevCache) => {
              const existing = prevCache[1] || [];
              const mergedMap = new Map(existing.map((j) => [j.id, j]));
              let changed = existing.length === 0;
              initialDocs.forEach((docItem) => {
                if (!mergedMap.has(docItem.id)) changed = true;
                mergedMap.set(docItem.id, docItem);
              });
              if (!changed) return prevCache;
              const sorted = Array.from(mergedMap.values())
                .sort((a, b) => (getJobTimestamp(b) || 0) - (getJobTimestamp(a) || 0))
                .slice(0, PAGE_SIZE);
              return { ...prevCache, 1: sorted };
            });
          }
          return;
        }

        const changes = snapshot.docChanges();
        if (changes.length === 0) return;

        let hasNewMatchingJobs = false;
        let latestJobTitle = "";
        let latestJobCompany = "";

        setPageCache((prevCache) => {
          const currentPage1Jobs = [...(prevCache[1] || [])];
          let updated = false;

          changes.forEach((change) => {
            const data = { id: change.doc.id, ...change.doc.data() };

            if (change.type === "added") {
              if (matchJob(data)) {
                const existingIndex = currentPage1Jobs.findIndex((j) => j.id === data.id);
                if (existingIndex === -1) {
                  currentPage1Jobs.unshift(data);
                  hasNewMatchingJobs = true;
                  latestJobTitle = data.title || "New Opening";
                  latestJobCompany = data.company || "";
                  updated = true;
                }
              }
            } else if (change.type === "modified") {
              const existingIndex = currentPage1Jobs.findIndex((j) => j.id === data.id);
              if (existingIndex !== -1) {
                if (matchJob(data)) {
                  currentPage1Jobs[existingIndex] = data;
                } else {
                  currentPage1Jobs.splice(existingIndex, 1);
                }
                updated = true;
              }
            } else if (change.type === "removed") {
              const existingIndex = currentPage1Jobs.findIndex((j) => j.id === data.id);
              if (existingIndex !== -1) {
                currentPage1Jobs.splice(existingIndex, 1);
                updated = true;
              }
            }
          });

          if (!updated) return prevCache;

          // Always ensure newest first
          currentPage1Jobs.sort((a, b) => (getJobTimestamp(b) || 0) - (getJobTimestamp(a) || 0));

          return {
            ...prevCache,
            1: currentPage1Jobs,
          };
        });

        if (hasNewMatchingJobs) {
          showToast(
            `⚡ New opening live: "${latestJobTitle}"${latestJobCompany ? ` at ${latestJobCompany}` : ""}!`,
            "info"
          );
        }
      },
      (err) => {
        console.error("Live jobs listener error:", err);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [matchJob, showToast]);

  const currentJobs = useMemo(() => {
    return pageCache[currentPage] || [];
  }, [pageCache, currentPage]);

  const currentJobsCountRef = useRef(0);
  useEffect(() => {
    currentJobsCountRef.current = currentJobs.length;
  }, [currentJobs.length]);

  useEffect(() => {
    if (loading) return;
    const listKey = `${location.pathname}:${category}`;
    if (lastTrackedListRef.current === listKey) return;
    lastTrackedListRef.current = listKey;
    if (isHomePage) {
      trackHomepageView(category, currentJobsCountRef.current);
    } else {
      trackJobListView({
        listName: location.pathname,
        category,
        resultCount: currentJobsCountRef.current,
        pageType: "job_listing",
      });
    }
  }, [loading, isHomePage, category, location.pathname]);

  // Debounced search & filter analytics (zero PII, deduplicated against async count updates)
  const lastTrackedSearchRef = useRef("");
  const prevFilterSigRef = useRef("");
  useEffect(() => {
    const q = searchTerm.trim();
    if (!q) {
      lastTrackedSearchRef.current = "";
      return;
    }
    if (loading) return;
    const searchKey = `${location.pathname}:${q.toLowerCase()}`;
    if (lastTrackedSearchRef.current === searchKey) return;

    const timer = setTimeout(() => {
      lastTrackedSearchRef.current = searchKey;
      trackSearchJobs(q, currentJobsCountRef.current, location.pathname);
    }, 700);
    return () => clearTimeout(timer);
  }, [searchTerm, loading, location.pathname]);

  useEffect(() => {
    if (loading) return;
    const sig = `${category}:${JSON.stringify(filters)}`;
    if (sig === prevFilterSigRef.current) return;
    prevFilterSigRef.current = sig;
    trackFilterJobs(filters, currentJobsCountRef.current, category);
  }, [filters, loading, category]);

  // Toggle individual job selection for admin LinkedIn batch sharing
  const handleToggleSelectJob = useCallback((jobId) => {
    setSelectedJobIds((prev) => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  }, []);

  // Quick preset batch selection
  const handleSelectBatch = useCallback((count) => {
    if (!currentJobs || currentJobs.length === 0) return;
    if (count === "all") {
      setSelectedJobIds(new Set(currentJobs.map((j) => j.id)));
      setCustomSelectCount(String(currentJobs.length));
    } else if (count === "clear") {
      setSelectedJobIds(new Set());
      setCustomSelectCount("0");
    } else {
      const num = Math.min(Number(count) || 1, currentJobs.length);
      setSelectedJobIds(new Set(currentJobs.slice(0, num).map((j) => j.id)));
      setCustomSelectCount(String(num));
    }
  }, [currentJobs]);

  const handleApplyCustomSelect = (e) => {
    e.preventDefault();
    const num = parseInt(customSelectCount, 10);
    if (!isNaN(num) && num > 0) {
      handleSelectBatch(num);
    }
  };

  const handleQuickCopySelected = async () => {
    if (!currentJobs || currentJobs.length === 0) return;
    const baseUrl = window.location.origin;

    const targetJobs =
      selectedJobIds.size > 0
        ? currentJobs.filter((j) => selectedJobIds.has(j.id))
        : currentJobs.slice(0, 10);

    const lines = [
      `🚀 Latest Verified Daily Tech Jobs | GetJobLink.in`,
      `🔥 100% direct company ATS links with zero recruiter spam or fees.\n`
    ];

    targetJobs.forEach((job, index) => {
      const num = index + 1;
      const title = job.title || "Software Engineering Role";
      const company = job.company || "Leading Tech Firm";
      const location = job.location && String(job.location).toLowerCase() !== "null" ? job.location : "India";
      let exp = "0+ yrs";
      if (job.experience && String(job.experience).toLowerCase() !== "null") {
        exp = String(job.experience).trim();
        if (exp.toLowerCase().includes("fresher")) exp = "Fresher (0-1 yr)";
      }
      const jobUrl = appendUtmParams(`${baseUrl}/job/${job.id}`, {
        source: "linkedin",
        medium: "social",
        campaign: `quick_${category}`,
      });

      lines.push(`${num}️⃣ ${title} — ${company}`);
      lines.push(`   📍 Location: ${location}`);
      lines.push(`   💼 Experience: ${exp}`);
      const displaySal = formatDisplaySalary(job.salary);
      if (displaySal) {
        lines.push(`   💰 Salary: ${displaySal}`);
      }
      lines.push(`   🔗 View Details & Apply: ${jobUrl}\n`);
    });

    const homeUtmUrl = appendUtmParams(baseUrl, {
      source: "linkedin",
      medium: "social",
      campaign: `quick_${category}`,
    });
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`👉 Explore 700+ verified daily tech jobs: ${homeUtmUrl}\n`);
    lines.push(`#Hiring #TechJobs #SoftwareEngineer #Developer #Freshers #JobSearch #GetJobLink`);

    const fullText = lines.join("\n");
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(fullText);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = fullText;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        textArea.remove();
      }
      setQuickCopied(true);
      showToast(`${targetJobs.length} jobs copied for LinkedIn!`);
      setTimeout(() => setQuickCopied(false), 2500);
    } catch (err) {
      console.error("Failed to copy:", err);
      showToast("Could not copy jobs", "error");
    }
  };

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 300, behavior: "smooth" });
  };

  // Header info based on category & homepage status
  const categoryHeader = useMemo(() => {
    if (isHomePage) {
      return {
        title: "Verified Daily Tech Jobs in India & Remote",
        badge: "Verified Daily Openings",
        description:
          "Direct official application links to Greenhouse, Lever, and Workday postings. Zero recruiter middlemen, automated resume skill matching, and free developer career tools.",
        seoTitle: "Verified Daily Tech Jobs in India & Remote",
        seoDesc:
          "Find verified daily tech jobs in India, remote, and worldwide. Apply via 100% direct company ATS links, plus free ATS resume checks and roadmaps.",
        canonical: "/",
      };
    }
    return {
      india: {
        title: "Indian Tech Jobs",
        badge: "India Openings",
        description: "Direct company opportunities across Bangalore, Hyderabad, Pune, NCR, and India.",
        seoTitle: "Indian Tech Jobs | Verified Daily Openings in Bengaluru, Hyderabad & NCR",
        seoDesc:
          "Discover daily verified tech jobs across India's top tech hubs. Direct ATS application links to startups, MNCs, and Global Capability Centers with zero application fees.",
        canonical: "/jobs/india",
      },
      world: {
        title: "International Jobs",
        badge: "Worldwide Roles",
        description: "Global tech opportunities in the United States, Europe, UK, Singapore, and worldwide.",
        seoTitle: "International Tech Jobs | Global Software Engineering Roles",
        seoDesc:
          "Verified international software engineering and tech opportunities across the US, UK, Germany, Canada, and global markets with direct employer application links.",
        canonical: "/jobs/world",
      },
      remote: {
        title: "Remote Jobs Worldwide",
        badge: "100% Remote",
        description: "Distributed and work-from-anywhere positions across engineering, product, and tech.",
        seoTitle: "Remote Tech Jobs Worldwide | Verified Work-From-Anywhere Roles",
        seoDesc:
          "Curated 100% remote software developer and tech positions. Direct company application links for distributed teams offering global compensation and flexible hours.",
        canonical: "/jobs/remote",
      },
    }[category];
  }, [isHomePage, category]);

  // Organization & WebSite JSON-LD Schema for Homepage
  const homeJsonLd = useMemo(() => {
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": "https://getjoblink.in/#website",
          url: "https://getjoblink.in",
          name: "GetJobLink",
          description: "Clean daily tech job openings, free ATS resume evaluations, and engineering career guides.",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://getjoblink.in/jobs/india?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        },
        {
          "@type": "Organization",
          "@id": "https://getjoblink.in/#organization",
          name: "GetJobLink",
          url: "https://getjoblink.in",
          logo: "https://getjoblink.in/logo.jpeg",
          sameAs: [
            "https://x.com/GetJobLink",
            "https://github.com/Divyanshu9794/get-job-link",
            "https://linkedin.com/in/divyanshu-singh-3b433119b/",
          ],
        },
        ...(isHomePage
          ? []
          : [
              buildBreadcrumbJsonLd([
                { name: "Home", url: "/" },
                { name: categoryHeader.title, url: categoryHeader.canonical },
              ]),
            ]),
      ],
    };
  }, [isHomePage, categoryHeader]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 antialiased pb-16 transition-colors duration-150">
      {/* Dynamic SEO Meta Tags & Schema */}
      <SEO
        title={categoryHeader.seoTitle}
        description={categoryHeader.seoDesc}
        canonicalUrl={categoryHeader.canonical}
        jsonLd={homeJsonLd}
      />

      {/* Hero / Value Proposition Section */}
      {isHomePage ? (
        <section className="relative overflow-hidden gjl-hero-surface text-white border-b border-slate-800/80 py-10 sm:py-16">
          {/* Interactive 3D Digital Career City Background */}
          <div className="pointer-events-none absolute inset-0 z-0 opacity-65" aria-hidden="true">
            <Suspense fallback={null}>
              <DigitalCity3D />
            </Suspense>
          </div>
          <div className="pointer-events-none absolute inset-0 gjl-hero-grid z-0 opacity-45" aria-hidden="true" />
          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Column: Copy, Functional Search, Quick Filters & CTAs */}
              <div className="lg:col-span-7 space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center space-x-1.5 gjl-glass text-blue-200 px-3 py-1 rounded-full text-xs font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                    <span>{categoryHeader.badge}</span>
                  </div>
                  <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-1 rounded-full">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                    </span>
                    <span>Direct Official ATS Links</span>
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-[1.08]">
                  Your Next Tech Opportunity{" "}
                  <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                    Exists Here.
                  </span>
                </h1>

                <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
                  Discover verified direct-hiring opportunities, understand your career fit, and build your next career move inside an interactive 3D career intelligence ecosystem.
                </p>

                {/* Functional Hero Job Search */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    document.getElementById("live-jobs")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="gjl-glass rounded-2xl p-2 flex flex-col sm:flex-row gap-2 max-w-xl shadow-2xl shadow-slate-950/40"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder="Search role, technology, company, or city..."
                      aria-label="Search jobs by title, technology, company, or location"
                      className="w-full h-11 pl-10 pr-3 rounded-xl bg-white/10 focus:bg-white/15 text-white placeholder:text-slate-300 text-xs sm:text-sm outline-none border border-white/10 focus:border-blue-400/60 transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/30 transition-all shrink-0 cursor-pointer"
                  >
                    Search Jobs
                  </button>
                </form>

                {/* Region & Experience Quick Filters */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {[
                    { label: "India", to: "/jobs/india", active: category === "india" && !filters.experience },
                    { label: "Remote", to: "/jobs/remote", active: category === "remote" },
                    { label: "Worldwide", to: "/jobs/world", active: category === "world" },
                  ].map((pill) => (
                    <Link
                      key={pill.to}
                      to={pill.to}
                      className={`px-3 py-1.5 rounded-full font-bold transition-all ${
                        pill.active
                          ? "bg-white text-slate-900 shadow-sm"
                          : "gjl-glass text-slate-200 hover:bg-white/15"
                      }`}
                    >
                      {pill.label}
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      handleFilterChange({ ...filters, experience: filters.experience === "fresher" ? "" : "fresher" });
                      document.getElementById("live-jobs")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`px-3 py-1.5 rounded-full font-bold transition-all cursor-pointer ${
                      filters.experience === "fresher"
                        ? "bg-violet-500 text-white shadow-sm"
                        : "gjl-glass text-violet-200 hover:bg-white/15"
                    }`}
                  >
                    Fresher
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleFilterChange({ ...filters, experience: filters.experience === "1-3" ? "" : "1-3" });
                      document.getElementById("live-jobs")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`px-3 py-1.5 rounded-full font-bold transition-all cursor-pointer ${
                      filters.experience === "1-3"
                        ? "bg-cyan-500 text-white shadow-sm"
                        : "gjl-glass text-cyan-200 hover:bg-white/15"
                    }`}
                  >
                    Experienced
                  </button>
                </div>

                {/* Primary & Secondary CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <MagneticButton
                    as="a"
                    href="#live-jobs"
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all active:scale-95"
                  >
                    <span>Explore Jobs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </MagneticButton>
                  {currentUser ? (
                    <MagneticButton
                      as={Link}
                      to="/career-companion"
                      className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl gjl-glass hover:bg-white/15 text-white font-bold text-xs transition-colors"
                    >
                      <Zap className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Explore Career Intelligence</span>
                    </MagneticButton>
                  ) : (
                    <MagneticButton
                      as="button"
                      type="button"
                      onClick={async () => {
                        try {
                          await loginWithGoogle();
                        } catch {
                          showToast("Sign-in cancelled or unavailable.", "info");
                        }
                      }}
                      className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl gjl-glass hover:bg-white/15 text-white font-bold text-xs transition-colors cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5 text-blue-300" />
                      <span>Create Profile</span>
                    </MagneticButton>
                  )}
                  <Link
                    to="/ats-checker"
                    className="inline-flex items-center space-x-1.5 text-xs font-semibold text-blue-200 hover:text-white transition-colors px-2 py-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                    <span>ATS Resume Check</span>
                  </Link>
                </div>
              </div>

              {/* Right Column: Interactive 3D Career Intelligence Dashboard */}
              <div className="lg:col-span-5">
                <Suspense
                  fallback={
                    <div className="min-h-[320px] gjl-glass rounded-3xl animate-pulse" />
                  }
                >
                  <CareerHero3D jobs={currentJobs} totalActive={totalCount} />
                </Suspense>
              </div>
            </div>
          </div>
          <div id="live-jobs" className="absolute bottom-0 left-0 w-px h-px" />
        </section>
      ) : (
        <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-8 sm:py-12 transition-colors duration-150">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center space-x-1.5 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-900/60 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-full text-xs font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 animate-pulse" />
                    <span>{categoryHeader.badge}</span>
                  </div>
                  <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-2.5 py-1 rounded-full">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                    </span>
                    <span>100% Direct Official ATS</span>
                  </span>
                  <span className="hidden sm:inline-flex items-center space-x-1 text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 px-2.5 py-1 rounded-full">
                    <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    <span>Zero Recruiter Spam</span>
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                  {categoryHeader.title}
                </h1>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {categoryHeader.description}
                </p>
              </div>

              {/* Category Quick Pill Selector */}
              <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-400 hidden lg:block">
                  Region Filter
                </div>
                <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 shrink-0">
                  <Link
                    to="/jobs/india"
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                      category === "india"
                        ? "bg-white dark:bg-slate-750 text-blue-600 dark:text-blue-400 shadow-2xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>India</span>
                  </Link>
                  <Link
                    to="/jobs/world"
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                      category === "world"
                        ? "bg-white dark:bg-slate-750 text-blue-600 dark:text-blue-400 shadow-2xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>World</span>
                  </Link>
                  <Link
                    to="/jobs/remote"
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                      category === "remote"
                        ? "bg-white dark:bg-slate-750 text-blue-600 dark:text-blue-400 shadow-2xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Remote</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        {/* Retention Account Callout */}
        {!currentUser ? (
          <div className="p-4 rounded-2xl bg-blue-50 dark:bg-slate-900 border border-blue-200/70 dark:border-blue-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Zap className="w-4 h-4 fill-white" />
              </div>
              <div className="text-xs">
                <span className="font-bold text-slate-900 dark:text-white block sm:inline">
                  Unlock Personalized Match Intelligence & Bookmark Roles
                </span>
                <span className="text-slate-600 dark:text-slate-300 block sm:inline sm:ml-1.5">
                  Sign in with Google to auto-sync your resume skills and track applications.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={loginWithGoogle}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all active:scale-95 shrink-0 self-start sm:self-auto"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google</span>
            </button>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Signed in as{" "}
                <span className="font-bold">{currentUser.displayName || currentUser.email}</span>{" "}
                • Match Intelligence & Verified Passport Active
              </span>
            </div>
            <Link
              to="/for-you"
              className="font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center space-x-1"
            >
              <span>View Matched Jobs</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        )}

        <TrustBanner />

        {/* 1-Click Fast Discovery Chips Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Fast Filters:</span>
            {(filters.experience || filters.domain || filters.workMode) && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-blue-600 dark:text-blue-400 hover:underline font-bold"
              >
                Clear all filters
              </button>
            )}
          </div>
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() =>
                handleFilterChange({
                  ...filters,
                  experience:
                    filters.experience === "Fresher (0 - 1 Years)"
                      ? ""
                      : "Fresher (0 - 1 Years)",
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border ${
                filters.experience === "Fresher (0 - 1 Years)"
                  ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              🎓 Freshers (0-1 Yrs)
            </button>

            <Link
              to="/jobs/remote"
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border ${
                category === "remote"
                  ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              🌐 100% Remote Global
            </Link>

            <button
              type="button"
              onClick={() =>
                handleFilterChange({
                  ...filters,
                  domain: filters.domain === "ai-ml" ? "" : "ai-ml",
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border ${
                filters.domain === "ai-ml"
                  ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              🤖 AI / ML & GenAI
            </button>

            <button
              type="button"
              onClick={() =>
                handleFilterChange({
                  ...filters,
                  domain: filters.domain === "backend" ? "" : "backend",
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border ${
                filters.domain === "backend"
                  ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              ⚡ Distributed Backend
            </button>

            <button
              type="button"
              onClick={() =>
                handleFilterChange({
                  ...filters,
                  domain: filters.domain === "frontend" ? "" : "frontend",
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border ${
                filters.domain === "frontend"
                  ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              🎨 Full Stack & React
            </button>

            <button
              type="button"
              onClick={() =>
                handleFilterChange({
                  ...filters,
                  domain: filters.domain === "infra" ? "" : "infra",
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border ${
                filters.domain === "infra"
                  ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              ☁️ Cloud & Kubernetes
            </button>

            <Link
              to="/job-drops"
              className="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            >
              📦 Daily Job Drops
            </Link>

            <Link
              to="/hiring-radar"
              className="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            >
              📡 Hiring Signal Radar
            </Link>
          </div>
        </div>

        {/* Search & Filters */}
        <JobFilters
          searchTerm={searchTerm}
          onSearchChange={handleSearchChange}
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
        />

        {/* Error State */}
        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-5 mb-6 text-rose-800 dark:text-rose-200 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 text-xs sm:text-sm">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => {
                fetchedPagesRef.current.clear();
                setPageCache({});
                setCurrentPage(1);
                setRetryTick((t) => t + 1);
              }}
              className="px-3 py-1 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold rounded-lg text-xs hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 min-h-[82px] animate-pulse flex items-center justify-between"
              >
                <div className="flex items-center space-x-3 flex-1">
                  <div className="w-11 h-11 bg-slate-200 dark:bg-slate-800 rounded-xl shrink-0" />
                  <div className="space-y-2 flex-1 pr-4">
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                    <div className="h-3 bg-slate-100 dark:bg-slate-850 rounded w-1/2" />
                  </div>
                </div>
                <div className="w-12 h-3 bg-slate-100 dark:bg-slate-800 rounded" />
              </div>
            ))}
          </div>
        ) : currentJobs.length === 0 ? (
          /* Empty State */
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-4 shadow-xs my-6">
            <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center text-slate-400 dark:text-slate-500 mx-auto">
              <Briefcase className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No job openings found matching your criteria
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              We couldn't find any positions matching your selected category and filters. Try
              adjusting keywords or clearing filters.
            </p>
            <button
              onClick={handleClearFilters}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Search & Filters</span>
            </button>
          </div>
        ) : (
          /* Job Listing Cards */
          <div className="space-y-4">
            {/* Batch LinkedIn Share Toolbar - ADMIN ONLY */}
            {isAdmin && (
              <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white border border-blue-900/60 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-md space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center space-x-2">
                    <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-md tracking-wider">
                      Admin Curation
                    </span>
                    <span className="text-xs font-semibold text-blue-100">
                      {selectedJobIds.size} of {currentJobs.length} selected for LinkedIn
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-blue-200 mr-1 hidden sm:inline font-medium">Select:</span>
                    {[5, 10, 15, 20, "all"].map((val) => {
                      const isSelected =
                        val === "all"
                          ? selectedJobIds.size === currentJobs.length && currentJobs.length > 0
                          : selectedJobIds.size === val;
                      return (
                        <button
                          key={val}
                          onClick={() => handleSelectBatch(val)}
                          className={`px-2 py-0.5 rounded-lg text-xs font-bold transition-all ${
                            isSelected
                              ? "bg-amber-400 text-slate-900 shadow-2xs"
                              : "bg-white/10 hover:bg-white/20 text-white"
                          }`}
                        >
                          {val === "all" ? `All (${currentJobs.length})` : `Top ${val}`}
                        </button>
                      );
                    })}

                    <form onSubmit={handleApplyCustomSelect} className="flex items-center space-x-1 pl-1">
                      <input
                        type="number"
                        min="1"
                        max={currentJobs.length}
                        value={customSelectCount}
                        onChange={(e) => setCustomSelectCount(e.target.value)}
                        className="w-12 h-6 px-1 text-center bg-white/20 text-white border border-white/20 rounded-md text-xs font-bold focus:outline-none focus:bg-white focus:text-slate-900"
                        placeholder="N"
                        title="Enter custom number of jobs to select"
                      />
                      <button
                        type="submit"
                        className="px-2 py-0.5 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-xs font-bold transition-colors"
                      >
                        Pick
                      </button>
                    </form>

                    {selectedJobIds.size > 0 && (
                      <button
                        onClick={() => handleSelectBatch("clear")}
                        className="px-2 py-0.5 text-xs text-blue-300 hover:text-white underline ml-1"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-900/60">
                  <span className="text-[11px] text-blue-300">
                    💡 Click checkboxes directly on job cards to cherry-pick specific positions.
                  </span>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={handleQuickCopySelected}
                      disabled={selectedJobIds.size === 0 && currentJobs.length === 0}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/15 transition-all disabled:opacity-50"
                      title="Quick copy selected jobs directly to clipboard"
                    >
                      {quickCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-300 font-bold">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Quick Copy {selectedJobIds.size > 0 ? `(${selectedJobIds.size})` : "Top 10"}</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => setShareModalOpen(true)}
                      className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold rounded-xl shadow-xs transition-all"
                      title="Preview and customize LinkedIn post text"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Preview &amp; Copy for LinkedIn ({selectedJobIds.size > 0 ? selectedJobIds.size : (currentJobs.length > 10 ? 10 : currentJobs.length)})</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {currentJobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  isAdmin={isAdmin}
                  isSelected={selectedJobIds.has(job.id)}
                  onToggleSelect={handleToggleSelectJob}
                />
              ))}
            </div>

            {/* Pagination Controls */}
            <Pagination
              currentPage={currentPage}
              pageSize={PAGE_SIZE}
              totalCount={totalCount}
              hasMore={hasMore}
              onPageChange={handlePageChange}
            />
          </div>
        )}

        {/* GetJobLink 2.0 Homepage Sections (Real Firestore / Snapshot Data) */}
        {isHomePage && (
          <HomepageSections
            jobs={currentJobs}
            currentUser={currentUser}
            onOpenDigestModal={() => setDigestModalOpen(true)}
            onLogin={async () => {
              try {
                await loginWithGoogle();
              } catch {
                showToast("Sign-in cancelled or unavailable.", "info");
              }
            }}
          />
        )}

        {/* Editorial Guides & Salary Benchmarks Promotion */}
        <section className="mt-12 pt-10 border-t border-slate-200 dark:border-slate-800 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-1">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Original Technical Publications</span>
              </div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Engineering Career Guides &amp; Interview Roadmaps
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Authoritative, research-backed roadmaps written by engineers for engineers.
              </p>
            </div>
            <Link
              to="/career-guides"
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
            >
              <span>View all {CAREER_GUIDES.length} guides</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {CAREER_GUIDES.slice(0, 4).map((guide) => (
              <Link
                key={guide.slug}
                to={`/career-guides/${guide.slug}`}
                className="group p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 transition-all flex flex-col justify-between shadow-2xs hover:shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-2">
                    <span className="font-bold text-blue-600 dark:text-blue-400">{guide.category}</span>
                    <span>{guide.readTime}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 mb-2">
                    {guide.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed mb-4">
                    {guide.description}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                  <span>Read Guide</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>

          {/* Proprietary Feature Callout: Salary & ATS Keyword Benchmark */}
          <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-md">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-950 text-blue-200 border border-blue-800">
                <TrendingUp className="w-3.5 h-3.5 text-blue-300" />
                <span>Proprietary Tool • 2026 Edition</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Tech Salary Percentiles &amp; ATS Keyword Alignment Engine
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Benchmark your compensation against verified P25–P90 percentiles across Indian Startups, MNC Tech Centers, and Global Remote contracts. Check your resume against the exact 10 mandatory ATS keywords recruiters screen for.
              </p>
            </div>
            <Link
              to="/salary-benchmark"
              className="inline-flex items-center justify-center space-x-2 px-6 py-3.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-extrabold text-xs shadow-lg transition-all shrink-0 hover:scale-102"
            >
              <span>Explore Benchmark Engine</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Curated Programmatic Category Internal Links */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Browse Verified Roles by Specialization &amp; Tech Hub
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {[
                { to: "/jobs/fresher", label: "Fresher SDE Jobs" },
                { to: "/jobs/software-engineer", label: "Software Engineer Jobs" },
                { to: "/jobs/frontend-developer", label: "Frontend Developer" },
                { to: "/jobs/react-developer", label: "React.js Developer" },
                { to: "/jobs/full-stack-developer", label: "Full-Stack Engineer" },
                { to: "/jobs/backend-developer", label: "Backend Engineer" },
                { to: "/jobs/java-developer", label: "Java & Spring Boot" },
                { to: "/jobs/python-developer", label: "Python Developer" },
                { to: "/jobs/nodejs-developer", label: "Node.js Developer" },
                { to: "/jobs/devops-engineer", label: "DevOps & SRE" },
                { to: "/jobs/internships", label: "Tech Internships" },
                { to: "/jobs/bengaluru", label: "Bengaluru Jobs" },
                { to: "/jobs/hyderabad", label: "Hyderabad Jobs" },
                { to: "/jobs/pune", label: "Pune Jobs" },
                { to: "/jobs/delhi-ncr", label: "Delhi NCR Jobs" },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* LinkedIn Batch Sharing Modal - ADMIN ONLY */}
        {isAdmin && (
          <LinkedInBatchShareModal
            isOpen={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            jobs={currentJobs}
            category={category}
            initialSelectedIds={selectedJobIds}
          />
        )}

        {/* Daily / Weekly Email Digest Modal */}
        <NewsletterDigestModal
          isOpen={digestModalOpen}
          onClose={() => setDigestModalOpen(false)}
        />
      </main>
    </div>
  );
}
