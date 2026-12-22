import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  doc,
  getDoc,
} from "firebase/firestore";
import {
  Building2,
  MapPin,
  Calendar,
  Sparkles,
  ArrowLeft,
  ExternalLink,
  ChevronRight,
  Heart,
} from "lucide-react";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  followCompanyInWatchlist,
  loadCompanyWatchlist,
  unfollowCompanyInWatchlist,
} from "../services/watchlistService";
import {
  normalizeCompanyName,
  createCompanySlug,
  processHiringRadarData,
} from "../utils/hiringRadarAnalytics.js";
import {
  getCompanyColor,
  getCompanyInitials,
  timeAgo,
  getApplyUrl,
  formatDisplaySalary,
} from "../utils/jobClassification";
import { fetchActiveJobsShared, getCachedActiveJobsSync } from "../utils/sharedJobsService";
import { trackApplyClick, trackCompanyWatchlistToggle } from "../utils/gaAnalytics";
import SEO from "../components/SEO";

export default function CompanyIntelligencePage() {
  const { companySlug } = useParams();
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState(null);
  const [companyJobs, setCompanyJobs] = useState([]);
  const [error, setError] = useState(null);
  const [watchlistCompanies, setWatchlistCompanies] = useState([]);
  const [togglingFollow, setTogglingFollow] = useState(false);

  useEffect(() => {
    let isMounted = true;

    // 1. Instant hydration from cached jobs session (0ms perceived load)
    let hasLoadedFromCache = false;
    try {
      const list = getCachedActiveJobsSync();
      if (Array.isArray(list) && list.length > 0) {
        const cachedMatched = [];
        list.forEach((job) => {
          const norm = normalizeCompanyName(job.company);
          const slug = createCompanySlug(norm);
          if (slug === companySlug) {
            cachedMatched.push(job);
          }
        });

        if (cachedMatched.length > 0) {
          cachedMatched.sort((a, b) => {
            const tA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : a.createdAt || 0;
            const tB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : b.createdAt || 0;
            return tB - tA;
          });
          setCompanyJobs(cachedMatched);
          const fullAgg = processHiringRadarData(cachedMatched);
          const derived =
            (fullAgg?.companyDict && fullAgg.companyDict[companySlug]) ||
            fullAgg?.companies?.find((c) => c.slug === companySlug) ||
            fullAgg?.companies?.[0] || {
              companyName: cachedMatched[0]?.company || companySlug.replace(/-/g, " "),
              slug: companySlug,
              activeJobs: cachedMatched.length,
              locations: Array.from(new Set(cachedMatched.map((j) => j.location).filter(Boolean))),
              topSkills: [],
              recentJobs: cachedMatched,
            };
          if (derived) {
            setCompany(derived);
            setLoading(false);
            hasLoadedFromCache = true;
          }
        }
      }
    } catch (e) {
      console.warn("Company cache read error:", e);
    }

    if (!hasLoadedFromCache) {
      setLoading(true);
    }
    setError(null);

    async function loadCompanyData() {
      if (!companySlug) return;

      try {
        // Parallel fetch: check pre-aggregated doc AND shared jobs cache
        const [compRes, allJobsRes] = await Promise.allSettled([
          getDoc(doc(db, "company_analytics", companySlug)),
          fetchActiveJobsShared(400),
        ]);

        if (!isMounted) return;

        let compData = null;
        if (compRes.status === "fulfilled" && compRes.value?.exists?.()) {
          compData = compRes.value.data();
          setCompany(compData);
          if (compData.recentJobs && compData.recentJobs.length > 0) {
            setCompanyJobs(compData.recentJobs);
          }
        }

        const allJobs = allJobsRes.status === "fulfilled" && Array.isArray(allJobsRes.value) ? allJobsRes.value : [];
        if (allJobs.length > 0) {
          const matchedJobs = [];
          allJobs.forEach((data) => {
            const norm = normalizeCompanyName(data.company);
            const slug = createCompanySlug(norm);
            if (slug === companySlug) {
              matchedJobs.push(data);
            }
          });

          // Sort descending by date
          matchedJobs.sort((a, b) => {
            const tA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : a.createdAt || 0;
            const tB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : b.createdAt || 0;
            return tB - tA;
          });

          if (isMounted) {
            if (matchedJobs.length > 0) {
              setCompanyJobs(matchedJobs);
              if (!compData) {
                const fullAgg = processHiringRadarData(matchedJobs);
                const derived =
                  (fullAgg?.companyDict && fullAgg.companyDict[companySlug]) ||
                  fullAgg?.companies?.find((c) => c.slug === companySlug) ||
                  fullAgg?.companies?.[0] || {
                    companyName: matchedJobs[0]?.company || companySlug.replace(/-/g, " "),
                    slug: companySlug,
                    activeJobs: matchedJobs.length,
                    locations: Array.from(new Set(matchedJobs.map((j) => j.location).filter(Boolean))),
                    topSkills: [],
                    recentJobs: matchedJobs,
                  };
                setCompany(derived);
              }
            } else if (!compData && !hasLoadedFromCache) {
              setError("No hiring data found for this company on GetJobLink.");
            }
          }
        }
      } catch (err) {
        console.error("Error loading company intelligence:", err);
        if (isMounted && !hasLoadedFromCache) {
          setError("Failed to load company profile. Please try refreshing.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadCompanyData();

    return () => {
      isMounted = false;
    };
  }, [companySlug]);

  const companyName = company?.companyName || (companySlug ? companySlug.replace(/-/g, " ") : "Company");
  const color = getCompanyColor(companyName);
  const initials = getCompanyInitials(companyName);

  useEffect(() => {
    let mounted = true;
    loadCompanyWatchlist(currentUser?.uid)
      .then((res) => {
        if (mounted) setWatchlistCompanies(res.companies || []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [currentUser?.uid]);

  const isFollowed = watchlistCompanies.some(
    (c) => (c.companySlug || createCompanySlug(normalizeCompanyName(c.companyName || ""))) === companySlug
  );

  const handleToggleWatchlist = async () => {
    setTogglingFollow(true);
    try {
      if (isFollowed) {
        await unfollowCompanyInWatchlist(currentUser?.uid, companyName);
        setWatchlistCompanies((prev) =>
          prev.filter(
            (c) =>
              (c.companySlug || createCompanySlug(normalizeCompanyName(c.companyName || ""))) !==
              companySlug
          )
        );
        trackCompanyWatchlistToggle(companyName, false, "company_profile");
        showToast(`Removed ${companyName} from your Watchlist.`, "info");
      } else {
        const res = await followCompanyInWatchlist(currentUser?.uid, companyName, watchlistCompanies);
        if (!res.duplicate) {
          setWatchlistCompanies((prev) => [res.item, ...prev]);
          trackCompanyWatchlistToggle(companyName, true, "company_profile");
        }
        showToast(`Following ${companyName} in your Watchlist!`);
      }
    } catch (err) {
      showToast(err?.message || "Could not update Watchlist.", "error");
    } finally {
      setTogglingFollow(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 antialiased pb-20 transition-colors duration-150">
      <SEO
        title={`${companyName} Hiring Radar & Open Tech Jobs | GetJobLink`}
        description={`Explore verified job openings, in-demand technical skills, and hiring activity trends for ${companyName} on GetJobLink.`}
        canonicalUrl={`https://getjoblink.in/hiring-radar/company/${companySlug}`}
      />

      {/* Top Breadcrumb Header */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-6 transition-colors duration-150">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Link
            to="/hiring-radar"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline mb-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Hiring Radar</span>
          </Link>

          {/* Company Profile Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div
                className={`w-16 h-16 rounded-2xl ${color.bg} ${color.text} ${color.border} border flex items-center justify-center font-black text-xl shadow-xs shrink-0`}
              >
                {initials}
              </div>
              <div>
                <div className="flex items-center space-x-2.5">
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                    {companyName}
                  </h1>
                  {company?.trend && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 uppercase">
                      {company.trend}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center space-x-2">
                  <span>Hiring Intelligence &amp; Verified Job Openings</span>
                </p>
              </div>
            </div>

            {/* Quick Stats Pill & Follow Toggle */}
            <div className="flex flex-wrap items-center gap-3 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                disabled={togglingFollow}
                onClick={handleToggleWatchlist}
                className={`inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold border transition-colors ${
                  isFollowed
                    ? "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                    : "bg-blue-600 hover:bg-blue-700 border-blue-600 text-white"
                }`}
              >
                <Heart className={`w-4 h-4 ${isFollowed ? "fill-rose-500 text-rose-500" : ""}`} />
                <span>{isFollowed ? "Following Company" : "Follow Company"}</span>
              </button>

              <div className="flex items-center space-x-3 bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block">Active Listings</span>
                <span className="font-extrabold text-slate-900 dark:text-white text-sm">
                  {companyJobs.length || company?.activeJobs || 0} Openings
                </span>
              </div>
              <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />
              <div>
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block">Added (7d)</span>
                <span className="font-extrabold text-emerald-700 dark:text-emerald-400 text-sm">
                  +{company?.jobsLast7d || 0}
                </span>
              </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {loading && (
          <div className="space-y-4">
            <div className="h-32 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 animate-pulse" />
            <div className="h-64 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 animate-pulse" />
          </div>
        )}

        {error && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <Building2 className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{error}</h2>
            <Link
              to="/hiring-radar"
              className="inline-flex items-center space-x-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <span>Explore all hiring companies</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {!loading && company && (
          <>
            {/* Intelligence Summary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: Hiring Locations */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Hiring Locations</span>
                </span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {company.locations && company.locations.length > 0 ? (
                    company.locations.map((loc) => (
                      <span key={loc} className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md font-medium">
                        {loc}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 dark:text-slate-500">Locations disclosed per listing</span>
                  )}
                </div>
              </div>

              {/* Card 2: Most Common Skills */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Top Required Skills</span>
                </span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {company.topSkills && company.topSkills.length > 0 ? (
                    company.topSkills.map((skill) => (
                      <span key={skill} className="text-xs bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900/60 px-2 py-0.5 rounded-md font-semibold">
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 dark:text-slate-500">Engineering skills specified in job descriptions</span>
                  )}
                </div>
              </div>

              {/* Card 3: Hiring Observation Dates */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Ingestion Timeline</span>
                </span>
                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-1">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500">First observed: </span>
                    <strong className="text-slate-800 dark:text-slate-200">
                      {company.firstObservedAt ? new Date(company.firstObservedAt).toLocaleDateString() : "Active this period"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-slate-500">Last job added: </span>
                    <strong className="text-slate-800 dark:text-slate-200">
                      {company.lastJobAddedAt ? timeAgo(company.lastJobAddedAt) : "Recently"}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Job Openings List */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                    Active Job Openings at {companyName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Direct authenticated employer links verified by GetJobLink
                  </p>
                </div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                  {companyJobs.length} {companyJobs.length === 1 ? "Listing" : "Listings"}
                </span>
              </div>

              <div className="space-y-3">
                {companyJobs.map((job) => {
                  const applyUrl = getApplyUrl(job);

                  return (
                    <div
                      key={job.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <Link
                            to={`/job/${job.id}`}
                            className="font-bold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate hover:underline"
                          >
                            {job.title}
                          </Link>
                          {job.isRemote && (
                            <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.2 rounded border border-emerald-200 dark:border-emerald-800 uppercase">
                              Remote
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex items-center space-x-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                            <span>{job.location || "India"}</span>
                          </span>
                          {job.experience && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">•</span>
                              <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.2 rounded text-[11px]">
                                {job.experience}
                              </span>
                            </>
                          )}
                          {formatDisplaySalary(job.salary) && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">•</span>
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold text-[11px]">
                                {formatDisplaySalary(job.salary)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center space-x-2 shrink-0">
                        <Link
                          to={`/job/${job.id}`}
                          className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors"
                        >
                          Details &amp; ATS
                        </Link>
                        <a
                          href={applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            trackApplyClick(job, {
                              source: "company_intelligence",
                              pageType: "company_intelligence",
                              applicationUrl: applyUrl,
                            })
                          }
                          className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
                        >
                          <span>Apply</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
