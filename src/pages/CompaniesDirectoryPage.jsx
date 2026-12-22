import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Search,
  ChevronRight,
  ArrowRight,
  Heart,
  Sparkles,
  ExternalLink,
  LogIn,
} from "lucide-react";
import SEO from "../components/SEO";
import {
  getApplyUrl,
  getCompanyColor,
  getCompanyInitials,
  getJobTimestamp,
  isRemoteJob,
  timeAgo,
} from "../utils/jobClassification";
import { createCompanySlug, normalizeCompanyName } from "../utils/hiringRadarAnalytics";
import { classifyJobDomain, TECH_DOMAINS } from "../utils/careerIntelligence";
import { fetchActiveJobsShared, getCachedActiveJobsSync } from "../utils/sharedJobsService";
import {
  followCompanyInWatchlist,
  getWatchlistLastSeenAt,
  loadCompanyWatchlist,
  markWatchlistVisitedNow,
  unfollowCompanyInWatchlist,
} from "../services/watchlistService";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  trackApplyClick,
  trackCompanyWatchlistToggle,
} from "../utils/gaAnalytics";

export default function CompaniesDirectoryPage() {
  const { currentUser, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewTab, setViewTab] = useState("all"); // "all" | "watchlist"
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDomain, setSelectedDomain] = useState("all");
  const [watchlistRoleFilter, setWatchlistRoleFilter] = useState("");
  const [watchlistLocationFilter, setWatchlistLocationFilter] = useState("all");
  const [watchlistItems, setWatchlistItems] = useState([]);
  const [previousVisitTs, setPreviousVisitTs] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const cached = getCachedActiveJobsSync();
    if (cached && cached.length > 0) {
      setJobs(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    async function loadDirectory() {
      try {
        const records = await fetchActiveJobsShared(400);
        if (!isMounted) return;
        if (records && records.length > 0) {
          setJobs(records);
        }
      } catch (err) {
        console.error("Failed to load companies directory:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadDirectory();
    return () => {
      isMounted = false;
    };
  }, []);

  // Load candidate's Company Watchlist + track previous visit for "New openings" highlight
  useEffect(() => {
    let isMounted = true;
    const uidKey = currentUser?.uid || "guest";
    const lastSeen = getWatchlistLastSeenAt(uidKey);
    setPreviousVisitTs(lastSeen);

    loadCompanyWatchlist(currentUser?.uid)
      .then((res) => {
        if (!isMounted) return;
        setWatchlistItems(res.companies || []);
        markWatchlistVisitedNow(uidKey);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentUser?.uid]);

  const followedSlugSet = useMemo(
    () =>
      new Set(
        watchlistItems.map(
          (item) => item.companySlug || createCompanySlug(normalizeCompanyName(item.companyName || item))
        )
      ),
    [watchlistItems]
  );

  const toggleFollow = async (companyName) => {
    const slug = createCompanySlug(normalizeCompanyName(companyName));
    const isCurrentlyFollowed = followedSlugSet.has(slug);

    try {
      if (isCurrentlyFollowed) {
        await unfollowCompanyInWatchlist(currentUser?.uid, companyName);
        setWatchlistItems((prev) =>
          prev.filter(
            (i) =>
              (i.companySlug || createCompanySlug(normalizeCompanyName(i.companyName || ""))) !== slug
          )
        );
        trackCompanyWatchlistToggle(companyName, false, "companies_directory");
        showToast(`Unfollowed ${companyName}`, "info");
      } else {
        const res = await followCompanyInWatchlist(currentUser?.uid, companyName, watchlistItems);
        if (!res.duplicate) {
          setWatchlistItems((prev) => [res.item, ...prev]);
          trackCompanyWatchlistToggle(companyName, true, "companies_directory");
        }
        showToast(
          currentUser
            ? `Added ${companyName} to your Watchlist!`
            : `Added ${companyName} locally. Sign in to sync Watchlist across devices.`
        );
      }
    } catch (err) {
      showToast(err?.message || "Could not update company watchlist.", "error");
    }
  };

  const companies = useMemo(() => {
    const map = {};
    jobs.forEach((job) => {
      const raw = job.company?.trim();
      if (!raw) return;
      const slug = createCompanySlug(normalizeCompanyName(raw));
      if (!map[slug]) {
        map[slug] = {
          name: raw,
          slug,
          locations: new Set(),
          domains: new Set(),
          jobCount: 0,
          newSinceVisit: 0,
          hasRemote: false,
        };
      }
      map[slug].jobCount++;
      if (previousVisitTs > 0 && (getJobTimestamp(job) || 0) > previousVisitTs) {
        map[slug].newSinceVisit++;
      }
      if (job.location) map[slug].locations.add(job.location);
      if (isRemoteJob(job)) map[slug].hasRemote = true;
      map[slug].domains.add(classifyJobDomain(job));
    });

    return Object.values(map).sort((a, b) => b.jobCount - a.jobCount);
  }, [jobs, previousVisitTs]);

  const filteredCompanies = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return companies.filter((c) => {
      if (viewTab === "watchlist" && !followedSlugSet.has(c.slug)) return false;
      const matchSearch = !term || String(c.name || "").toLowerCase().includes(term);
      const matchDomain = selectedDomain === "all" || c.domains.has(selectedDomain);
      return matchSearch && matchDomain;
    });
  }, [companies, searchTerm, selectedDomain, viewTab, followedSlugSet]);

  const watchlistJobs = useMemo(() => {
    if (followedSlugSet.size === 0) return [];
    const roleQ = watchlistRoleFilter.toLowerCase().trim();
    return jobs
      .filter((j) => {
        const slug = createCompanySlug(normalizeCompanyName(j.company || ""));
        if (!followedSlugSet.has(slug)) return false;
        if (roleQ && !`${j.title || ""} ${j.company || ""} ${j.domain || ""}`.toLowerCase().includes(roleQ)) {
          return false;
        }
        if (
          watchlistLocationFilter !== "all" &&
          !String(j.location || "").toLowerCase().includes(watchlistLocationFilter.toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (getJobTimestamp(b) || 0) - (getJobTimestamp(a) || 0));
  }, [jobs, followedSlugSet, watchlistRoleFilter, watchlistLocationFilter]);

  const watchlistLocations = useMemo(() => {
    const locs = new Set();
    jobs.forEach((j) => {
      const slug = createCompanySlug(normalizeCompanyName(j.company || ""));
      if (followedSlugSet.has(slug) && j.location) {
        locs.add(String(j.location).split(",")[0].trim());
      }
    });
    return Array.from(locs).slice(0, 15);
  }, [jobs, followedSlugSet]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <SEO
        title="Companies Directory & Watchlist - Top Technology Employers | GetJobLink"
        description="Follow companies like Google, Microsoft, Amazon, Adobe, and Atlassian. Track verified openings, hiring locations, and new listings in your Company Watchlist."
        canonicalUrl="https://getjoblink.in/companies"
      />

      {/* Header Banner */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-10 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mb-4 font-medium">
            <Link to="/" className="hover:text-blue-600 dark:hover:text-blue-400">Home</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-slate-900 dark:text-white font-semibold">Companies &amp; Watchlist</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Verified Employer Directory &amp; Watchlist</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                Companies &amp; <span className="text-blue-600 dark:text-blue-400">Watchlist</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Follow target employers to track active direct-apply openings, filter openings by role or city, and spot newly verified roles since your last visit.
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center space-x-6 shrink-0">
              <div>
                <div className="text-2xl font-black text-blue-600 dark:text-blue-400">{companies.length}</div>
                <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Hiring Companies</div>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
              <div>
                <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{followedSlugSet.size}</div>
                <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">In Watchlist</div>
              </div>
            </div>
          </div>

          {/* View Tabs & Filters */}
          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setViewTab("all")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  viewTab === "all"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                All Companies ({companies.length})
              </button>
              <button
                type="button"
                onClick={() => setViewTab("watchlist")}
                className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  viewTab === "watchlist"
                    ? "bg-rose-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${viewTab === "watchlist" ? "fill-white" : "text-rose-500"}`} />
                <span>My Watchlist ({followedSlugSet.size})</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 max-w-2xl lg:justify-end">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search company (Google, Adobe...)"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setSelectedDomain("all")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    selectedDomain === "all"
                      ? "bg-blue-600 text-white font-bold"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  All Tech
                </button>
                {Object.entries(TECH_DOMAINS).slice(0, 4).map(([id, info]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedDomain(id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                      selectedDomain === id
                        ? "bg-blue-600 text-white font-bold"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {info.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Sign-in Sync Notice when guest has followed companies */}
        {!currentUser && followedSlugSet.size > 0 && (
          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-blue-900 dark:text-blue-200 font-medium">
              Sign in to sync your Company Watchlist privately to your account and receive alerts when followed companies hire.
            </span>
            <button
              type="button"
              onClick={() => loginWithGoogle()}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In with Google</span>
            </button>
          </div>
        )}

        {/* Watchlist Jobs Feed (visible on My Watchlist tab) */}
        {viewTab === "watchlist" && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Active Openings from Your Followed Companies ({watchlistJobs.length})</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Filter openings from employers you follow by role or city.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="text"
                  value={watchlistRoleFilter}
                  onChange={(e) => setWatchlistRoleFilter(e.target.value)}
                  placeholder="Filter role (e.g. Frontend)..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <select
                  aria-label="Filter watchlist jobs by location"
                  value={watchlistLocationFilter}
                  onChange={(e) => setWatchlistLocationFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="all">All Locations</option>
                  {watchlistLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {followedSlugSet.size === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 space-y-2">
                <p>You aren&apos;t following any companies yet. Switch to All Companies to add target employers to your Watchlist.</p>
                <button
                  type="button"
                  onClick={() => setViewTab("all")}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold"
                >
                  Browse Hiring Companies
                </button>
              </div>
            ) : watchlistJobs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No active jobs currently match your watchlist filters.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {watchlistJobs.slice(0, 12).map((job) => {
                  const isNew = previousVisitTs > 0 && (getJobTimestamp(job) || 0) > previousVisitTs;
                  const applyUrl = getApplyUrl(job);
                  return (
                    <div
                      key={job.id}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/job/${job.id}`}
                            className="font-bold text-sm text-slate-900 dark:text-white hover:text-blue-600 line-clamp-1"
                          >
                            {job.title}
                          </Link>
                          {isNew && (
                            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                              New
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <strong className="text-slate-700 dark:text-slate-200">{job.company}</strong> &bull; {job.location || "India"} &bull; {timeAgo(job.createdAt || job.date)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700">
                        <Link to={`/job/${job.id}`} className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
                          Details &amp; Fit
                        </Link>
                        {applyUrl && (
                          <a
                            href={applyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackApplyClick(job, { source: "company_watchlist", applicationUrl: applyUrl })}
                            className="inline-flex items-center space-x-1 font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600"
                          >
                            <span>Apply Direct</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Directory Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse p-6"
              />
            ))}
          </div>
        ) : filteredCompanies.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
            <Building2 className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">No companies found</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {viewTab === "watchlist"
                ? "Follow companies from All Companies to see them here."
                : "Try adjusting your search query or domain filter."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCompanies.map((c) => {
              const isFollowed = followedSlugSet.has(c.slug);
              return (
                <div
                  key={c.slug}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-md hover:border-blue-300 dark:hover:border-blue-700 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm shrink-0 shadow-xs ${getCompanyColor(c.name).bg} ${getCompanyColor(c.name).text}`}
                        >
                          {getCompanyInitials(c.name)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                            {c.name}
                          </h3>
                          <div className="flex items-center space-x-2 text-[11px]">
                            <span className="text-blue-600 dark:text-blue-400 font-semibold">
                              {c.jobCount} active {c.jobCount === 1 ? "opening" : "openings"}
                            </span>
                            {isFollowed && c.newSinceVisit > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">
                                +{c.newSinceVisit} new
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleFollow(c.name)}
                        title={isFollowed ? "Remove from Watchlist" : "Add to Watchlist"}
                        aria-label={isFollowed ? `Unfollow ${c.name}` : `Follow ${c.name}`}
                        className={`p-2 rounded-xl transition-colors shrink-0 ${
                          isFollowed
                            ? "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFollowed ? "fill-rose-500" : ""}`} />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 my-3">
                      {Array.from(c.domains).slice(0, 3).map((domId) => (
                        <span
                          key={domId}
                          className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium px-2 py-0.5 rounded-md"
                        >
                          {TECH_DOMAINS[domId]?.name || domId}
                        </span>
                      ))}
                      {c.hasRemote && (
                        <span className="text-[10px] bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-semibold px-2 py-0.5 rounded-md">
                          Remote
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 truncate max-w-[150px]">
                      {Array.from(c.locations).slice(0, 2).join(", ") || "Global"}
                    </span>

                    <Link
                      to={`/companies/${c.slug}`}
                      className="inline-flex items-center space-x-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span>View Jobs</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
