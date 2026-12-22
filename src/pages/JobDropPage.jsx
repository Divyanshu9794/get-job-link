import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Zap,
  Clock,
  Share2,
  Check,
  Building2,
  Globe,
  GraduationCap,
  ChevronRight,
  Search,
  Heart,
  ShieldCheck,
  Calendar,
  Briefcase,
  ChevronLeft,
} from "lucide-react";
import JobCard from "../components/JobCard";
import SEO from "../components/SEO";
import { computeDailyJobDrop } from "../utils/careerIntelligence";
import { fetchActiveJobsShared, getCachedActiveJobsSync } from "../utils/sharedJobsService";
import { loadCompanyWatchlist } from "../services/watchlistService";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  getJobTimestamp,
  isIndiaJob,
  isRemoteJob,
  timeAgo,
} from "../utils/jobClassification";
import { createCompanySlug, normalizeCompanyName } from "../utils/hiringRadarAnalytics";
import {
  appendUtmParams,
  trackDailyJobDropView,
  trackFilterJobs,
  trackJobListView,
  trackJobShareCreated,
} from "../utils/gaAnalytics";

const PAGE_SIZE = 12;

export default function JobDropPage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState("all"); // "all" | "last24h" | "freshers" | "experienced" | "remote" | "multi" | "closingSoon"
  const [roleSearch, setRoleSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [experienceFilter, setExperienceFilter] = useState("all");
  const [onlyWatchlist, setOnlyWatchlist] = useState(false);
  const [followedSlugs, setFollowedSlugs] = useState(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [copied, setCopied] = useState(false);
  const [timeUntilNextDrop, setTimeUntilNextDrop] = useState({ hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    function updateCountdown() {
      const now = new Date();
      const nextDrop = new Date(now);
      nextDrop.setUTCHours(24, 0, 0, 0);
      const diffMs = Math.max(0, nextDrop.getTime() - now.getTime());
      setTimeUntilNextDrop({
        hours: Math.floor(diffMs / (1000 * 60 * 60)),
        minutes: Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diffMs % (1000 * 60)) / 1000),
      });
    }
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const cached = getCachedActiveJobsSync();
    if (cached && cached.length > 0) {
      setJobs(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    async function fetchDropData() {
      try {
        const records = await fetchActiveJobsShared(240);
        if (isMounted && records && records.length > 0) {
          setJobs(records);
        }
      } catch (err) {
        console.error("Failed to load daily jobs:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchDropData();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    loadCompanyWatchlist(currentUser?.uid)
      .then((res) => {
        if (!mounted) return;
        const slugs = new Set(
          (res.companies || [])
            .map((c) => c.companySlug || createCompanySlug(normalizeCompanyName(c.companyName || c)))
            .filter(Boolean)
        );
        setFollowedSlugs(slugs);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [currentUser?.uid]);

  const dropAnalytics = useMemo(() => computeDailyJobDrop(jobs), [jobs]);

  const baseTabJobs = useMemo(() => {
    if (selectedTab === "last24h") return dropAnalytics.last24hJobs;
    if (selectedTab === "freshers") return dropAnalytics.fresherJobs;
    if (selectedTab === "experienced") return dropAnalytics.experiencedJobs;
    if (selectedTab === "remote") return dropAnalytics.remoteJobs;
    if (selectedTab === "multi") return dropAnalytics.multiOpeningJobs;
    if (selectedTab === "closingSoon") return dropAnalytics.closingSoonJobs;
    return dropAnalytics.jobs;
  }, [selectedTab, dropAnalytics]);

  const locationOptions = useMemo(() => {
    const locs = new Set();
    baseTabJobs.forEach((j) => {
      if (j.location) locs.add(String(j.location).split(",")[0].trim());
    });
    return Array.from(locs).slice(0, 20);
  }, [baseTabJobs]);

  const filteredJobs = useMemo(() => {
    const q = roleSearch.toLowerCase().trim();
    return baseTabJobs.filter((job) => {
      if (q) {
        const hay = `${job.title || ""} ${job.company || ""} ${job.domain || ""} ${
          Array.isArray(job.skills) ? job.skills.join(" ") : job.skills || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (locationFilter !== "all") {
        if (!String(job.location || "").toLowerCase().includes(locationFilter.toLowerCase())) {
          return false;
        }
      }
      if (categoryFilter === "india" && !isIndiaJob(job)) return false;
      if (categoryFilter === "world" && (isIndiaJob(job) || isRemoteJob(job))) return false;
      if (categoryFilter === "remote" && !isRemoteJob(job)) return false;

      if (experienceFilter === "fresher") {
        const exp = String(job.experience || "").toLowerCase();
        if (!exp.includes("fresher") && !exp.includes("0") && !exp.includes("intern")) return false;
      } else if (experienceFilter === "experienced") {
        const exp = String(job.experience || "").toLowerCase();
        if (exp.includes("fresher") || exp.includes("0 - 1") || exp.includes("intern")) return false;
      }

      if (onlyWatchlist && followedSlugs.size > 0) {
        const slug = createCompanySlug(normalizeCompanyName(job.company || ""));
        if (!followedSlugs.has(slug)) return false;
      }

      return true;
    });
  }, [baseTabJobs, roleSearch, locationFilter, categoryFilter, experienceFilter, onlyWatchlist, followedSlugs]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedJobs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, safePage]);

  const listTrackedRef = useRef(false);
  const lastTabRef = useRef("all");

  useEffect(() => {
    if (loading || listTrackedRef.current) return;
    listTrackedRef.current = true;
    trackJobListView({
      listName: "/daily-jobs",
      category: "daily_jobs",
      resultCount: dropAnalytics.totalDropCount,
      pageType: "daily_jobs",
    });
    trackDailyJobDropView("all", dropAnalytics.totalDropCount);
  }, [loading, dropAnalytics.totalDropCount]);

  useEffect(() => {
    if (loading || selectedTab === lastTabRef.current) return;
    lastTabRef.current = selectedTab;
    trackFilterJobs({ drop_tab: selectedTab }, filteredJobs.length, "daily_jobs");
    trackDailyJobDropView(selectedTab, filteredJobs.length);
  }, [selectedTab, loading, filteredJobs.length]);

  const handleShareDrop = async () => {
    const url = appendUtmParams("https://getjoblink.in/daily-jobs", {
      source: "copy",
      medium: "social",
      campaign: "daily_drop_share",
    });
    try {
      if (navigator.share) {
        await navigator.share({
          title: `GetJobLink Daily Jobs (${dropAnalytics.totalDropCount} Verified Openings)`,
          text: "Explore today's verified direct ATS tech job openings on GetJobLink!",
          url,
        });
        trackJobShareCreated("native_drop_share", null);
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        trackJobShareCreated("copy_drop_link", null);
        showToast("Daily Jobs link copied to clipboard!");
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // Cancelled
    }
  };

  const resetFilters = () => {
    setRoleSearch("");
    setLocationFilter("all");
    setCategoryFilter("all");
    setExperienceFilter("all");
    setOnlyWatchlist(false);
    setSelectedTab("all");
    setCurrentPage(1);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <SEO
        title="Daily Tech Job Drop — Fresh Verified Openings | GetJobLink"
        description="Daily verified software engineering, fresher, experienced, and remote tech openings with direct company ATS application links."
        canonicalUrl="https://getjoblink.in/daily-jobs"
      />

      {/* Header Banner */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-9 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mb-4 font-medium">
            <Link to="/" className="hover:text-blue-600 dark:hover:text-blue-400">Home</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-slate-900 dark:text-white font-semibold">Daily Job Drop</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                <Zap className="w-3.5 h-3.5 text-blue-600" />
                <span>Verified Daily Drop &bull; {dropAnalytics.dropDate}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                Today&apos;s Tech <span className="text-blue-600 dark:text-blue-400">Job Drop</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Fresh active openings from the last 24 hours alongside fresher, experienced, remote, and multi-opening verified company roles. Direct ATS application links only.
              </p>
            </div>

            {/* Countdown Timer */}
            <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-lg flex flex-col justify-between min-w-[270px]">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="flex items-center space-x-1.5 font-semibold text-slate-300">
                  <Clock className="w-3.5 h-3.5 text-blue-400" />
                  <span>Next Drop Cycle</span>
                </span>
                <span className="text-[10px] font-mono">00:00 UTC</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center py-1.5">
                {[
                  { label: "Hours", val: timeUntilNextDrop.hours },
                  { label: "Minutes", val: timeUntilNextDrop.minutes },
                  { label: "Seconds", val: timeUntilNextDrop.seconds, highlight: true },
                ].map((t) => (
                  <div key={t.label} className="bg-slate-800/80 rounded-xl py-2 px-1 border border-slate-700/50">
                    <div
                      className={`text-2xl font-black font-mono ${
                        t.highlight ? "text-amber-400" : "text-white"
                      }`}
                    >
                      {String(t.val).padStart(2, "0")}
                    </div>
                    <div className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                      {t.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Summary Pills & Actions */}
          <div className="mt-7 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60">
                <Zap className="w-3.5 h-3.5" />
                <span>{dropAnalytics.last24hCount} Added in Last 24h</span>
              </span>
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>{dropAnalytics.fresherJobs.length} Fresher</span>
              </span>
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-900/60">
                <Briefcase className="w-3.5 h-3.5" />
                <span>{dropAnalytics.experiencedJobs.length} Experienced</span>
              </span>
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-900/60">
                <Globe className="w-3.5 h-3.5" />
                <span>{dropAnalytics.remoteJobs.length} Remote</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/companies"
                className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                <Heart className="w-3.5 h-3.5 text-rose-500" />
                <span>Company Watchlist ({followedSlugs.size})</span>
              </Link>
              <button
                type="button"
                onClick={handleShareDrop}
                className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copied ? "Link Copied!" : "Share Drop"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Segment Tabs */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
          {[
            { id: "all", label: `All Active Drop (${dropAnalytics.totalDropCount})` },
            { id: "last24h", label: `Last 24 Hours (${dropAnalytics.last24hCount})` },
            { id: "freshers", label: `Fresher & Intern (${dropAnalytics.fresherJobs.length})` },
            { id: "experienced", label: `Experienced (${dropAnalytics.experiencedJobs.length})` },
            { id: "remote", label: `Remote (${dropAnalytics.remoteJobs.length})` },
            { id: "multi", label: `Multi-Opening Cos (${dropAnalytics.multiOpeningJobs.length})` },
            ...(dropAnalytics.closingSoonJobs.length > 0
              ? [{ id: "closingSoon", label: `Closing Soon (${dropAnalytics.closingSoonJobs.length})` }]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSelectedTab(tab.id);
                setCurrentPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                selectedTab === tab.id
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filter Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs shadow-2xs">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={roleSearch}
              onChange={(e) => {
                setRoleSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Filter by role, company, or skill..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <select
            aria-label="Filter by location"
            value={locationFilter}
            onChange={(e) => {
              setLocationFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
          >
            <option value="all">All Locations</option>
            {locationOptions.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
          >
            <option value="all">All Regions</option>
            <option value="india">India</option>
            <option value="remote">Remote</option>
            <option value="world">Worldwide</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by experience"
              value={experienceFilter}
              onChange={(e) => {
                setExperienceFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
            >
              <option value="all">All Experience</option>
              <option value="fresher">Fresher (0-1 yr)</option>
              <option value="experienced">Experienced (1+ yrs)</option>
            </select>

            {followedSlugs.size > 0 && (
              <button
                type="button"
                onClick={() => {
                  setOnlyWatchlist((v) => !v);
                  setCurrentPage(1);
                }}
                title="Only show jobs from your Watchlist companies"
                className={`p-2 rounded-xl border transition-colors shrink-0 ${
                  onlyWatchlist
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                }`}
              >
                <Heart className={`w-4 h-4 ${onlyWatchlist ? "fill-white" : ""}`} />
              </button>
            )}
          </div>
        </div>

        {/* Multi-Opening Companies Strip */}
        {dropAnalytics.multiOpeningCompanies.length > 0 && (
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center space-x-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Companies with Multiple Verified Openings</span>
              </span>
              <Link to="/companies" className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline">
                View All Companies →
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {dropAnalytics.multiOpeningCompanies.slice(0, 10).map((c) => (
                <Link
                  key={c.name}
                  to={`/companies/${createCompanySlug(normalizeCompanyName(c.name))}`}
                  className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition-colors"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{c.name}</span>
                  <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold px-1.5 py-0.2 rounded-full">
                    {c.count} roles
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse p-6"
              />
            ))}
          </div>
        ) : paginatedJobs.length === 0 ? (
          <div className="text-center py-14 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 space-y-3">
            <Zap className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No matching verified openings in this view
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {selectedTab === "last24h"
                ? "No listings were published in the exact past 24 hours with your current filters. Try switching to All Active Drop or resetting filters."
                : "Try clearing your role/location filters or browsing all active opportunities."}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {paginatedJobs.map((job) => {
              const pubTs = getJobTimestamp(job);
              const verifiedRaw = job.verifiedAt || job.lastVerifiedAt || job.fetchedAt;
              return (
                <div key={job.id} className="space-y-1">
                  <JobCard job={job} />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 text-[11px] text-slate-500 dark:text-slate-400">
                    {pubTs > 0 && (
                      <span className="inline-flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>Published {timeAgo(pubTs)}</span>
                      </span>
                    )}
                    {verifiedRaw && (
                      <span className="inline-flex items-center space-x-1 text-emerald-600 dark:text-emerald-400">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Verified {timeAgo(verifiedRaw)}</span>
                      </span>
                    )}
                    {(job.expiresAt || job.validThrough) && (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        Closes: {new Date(job.expiresAt || job.validThrough).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  Page {safePage} of {totalPages} ({filteredJobs.length} verified openings)
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 font-bold"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 font-bold"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
