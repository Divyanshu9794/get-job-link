import { useState, useEffect, useMemo } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import {
  Briefcase,
  Sparkles,
  ArrowRight,
  Search,
  ChevronRight,
  BookOpen,
  FileCheck,
} from "lucide-react";
import { fetchActiveJobsShared, getCachedActiveJobsSync } from "../utils/sharedJobsService";
import JobCard from "../components/JobCard";
import SEO from "../components/SEO";
import NotFoundPage from "./NotFoundPage";
import { SEO_CATEGORIES, resolveSeoCategory, getCategoryEditorialInsights } from "../data/seoCategories";
import { isIndiaJob } from "../utils/jobClassification";
import { buildBreadcrumbJsonLd, isJobExpired } from "../utils/seoHelpers";
import { trackJobListView, trackSearchJobs } from "../utils/gaAnalytics";

const PAGE_SIZE = 24;

export default function SeoJobCategoryPage() {
  const { categorySlug } = useParams();
  const location = useLocation();
  const isIndiaPath = location.pathname.startsWith("/jobs/india/");
  const resolved = useMemo(
    () => resolveSeoCategory(categorySlug, isIndiaPath),
    [categorySlug, isIndiaPath]
  );

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
    setSearchTerm("");
  }, [categorySlug, isIndiaPath]);

  useEffect(() => {
    if (!resolved) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const cached = getCachedActiveJobsSync();
    if (cached && cached.length > 0) {
      const cachedMatched = cached.filter((job) => {
        if (isJobExpired(job)) return false;
        if (resolved.indiaScoped && !isIndiaJob(job)) return false;
        return resolved.filterFn(job);
      });
      setJobs(cachedMatched);
      setLoading(false);
    } else {
      setLoading(true);
    }

    async function fetchCategoryJobs() {
      try {
        const allJobs = await fetchActiveJobsShared(350);
        if (!isMounted) return;

        const matched = allJobs.filter((job) => {
          if (isJobExpired(job)) return false;
          if (resolved.indiaScoped && !isIndiaJob(job)) return false;
          return resolved.filterFn(job);
        });
        setJobs(matched);
        trackJobListView({
          listName: resolved.canonicalPath,
          category: resolved.resolvedSlug,
          resultCount: matched.length,
        });
      } catch (err) {
        console.error("Failed loading SEO category jobs:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchCategoryJobs();
    return () => {
      isMounted = false;
    };
  }, [resolved]);

  const filteredJobs = useMemo(() => {
    if (!searchTerm.trim()) return jobs;
    const q = searchTerm.toLowerCase();
    return jobs.filter(
      (j) =>
        j.title?.toLowerCase().includes(q) ||
        j.company?.toLowerCase().includes(q) ||
        j.location?.toLowerCase().includes(q)
    );
  }, [jobs, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
    if (!searchTerm.trim()) return;
    const timer = setTimeout(() => {
      trackSearchJobs(searchTerm.trim(), filteredJobs.length, resolved?.canonicalPath || "category");
    }, 600);
    return () => clearTimeout(timer);
  }, [searchTerm, filteredJobs.length, resolved?.canonicalPath]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const paginatedJobs = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, currentPage]);

  const seoTitle = useMemo(() => {
    if (!resolved) return "";
    if (resolved.indiaScoped) {
      return `${resolved.shortLabel} Jobs in India (Verified ATS Links) | GetJobLink`;
    }
    return resolved.title;
  }, [resolved]);

  const seoHeading = useMemo(() => {
    if (!resolved) return "";
    return resolved.indiaScoped ? `${resolved.heading} in India` : resolved.heading;
  }, [resolved]);

  const seoJsonLd = useMemo(() => {
    if (!resolved) return null;
    const crumbs = [{ name: "Home", url: "/" }];
    if (resolved.indiaScoped) {
      crumbs.push({ name: "India Tech Jobs", url: "/jobs/india" });
    }
    crumbs.push({ name: resolved.shortLabel, url: resolved.canonicalPath });

    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          name: seoHeading,
          description: resolved.metaDescription,
          url: `https://getjoblink.in${resolved.canonicalPath}`,
        },
        buildBreadcrumbJsonLd(crumbs),
      ],
    };
  }, [resolved, seoHeading]);

  if (!resolved) {
    return (
      <NotFoundPage
        title="Category Not Found (404)"
        heading="We couldn't find that job category"
        message={`No curated category matches "/jobs/${categorySlug}". Explore our verified India, Remote, and role-specific engineering categories below.`}
      />
    );
  }

  const isEmptyAfterLoad = !loading && jobs.length === 0;
  const relatedCategories = (resolved.relatedSlugs || [])
    .map((s) => SEO_CATEGORIES[s])
    .filter(Boolean);
  const editorialInsights = getCategoryEditorialInsights(resolved.resolvedSlug);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <SEO
        title={seoTitle}
        description={resolved.metaDescription}
        canonicalUrl={resolved.canonicalPath}
        noIndex={isEmptyAfterLoad}
        jsonLd={seoJsonLd}
      />

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
        <Link to="/" className="hover:text-blue-600 dark:hover:text-blue-400">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        {resolved.indiaScoped ? (
          <>
            <Link to="/jobs/india" className="hover:text-blue-600 dark:hover:text-blue-400">
              India Jobs
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
          </>
        ) : null}
        <span className="text-slate-900 dark:text-white font-semibold">{resolved.shortLabel}</span>
      </nav>

      {/* SEO Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs space-y-4">
        <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-3 py-1 rounded-full uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Verified Direct Requisitions</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
          {seoHeading}
        </h1>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
          {resolved.intro}
        </p>

        {/* Top Required Skills Chips */}
        <div className="pt-2 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">
            Core Skills Screened:
          </span>
          {resolved.topSkills.map((skill) => (
            <span
              key={skill}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
            >
              {skill}
            </span>
          ))}
        </div>

        {/* Regional Scope Switcher & Search Box */}
        <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search within ${resolved.shortLabel}...`}
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              to={`/jobs/${resolved.resolvedSlug}`}
              className={`px-3 py-2 rounded-xl font-bold border transition-colors ${
                !resolved.indiaScoped
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
            >
              All Locations
            </Link>
            {resolved.resolvedSlug !== "remote-tech" &&
              !["bengaluru", "hyderabad", "pune", "delhi-ncr"].includes(resolved.resolvedSlug) && (
                <Link
                  to={`/jobs/india/${resolved.resolvedSlug}`}
                  className={`px-3 py-2 rounded-xl font-bold border transition-colors ${
                    resolved.indiaScoped
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  India Only
                </Link>
              )}
          </div>
        </div>
      </div>

      {/* Jobs Count & Quick Links */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
        <span>
          {loading
            ? "Scanning verified career requisitions..."
            : `Showing ${paginatedJobs.length} of ${filteredJobs.length} active roles`}
        </span>
        <div className="flex items-center space-x-4">
          <Link to="/ats-checker" className="text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1">
            <FileCheck className="w-3.5 h-3.5" />
            <span>Check Resume ATS Score</span>
          </Link>
          <Link to="/jobs/india" className="text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1">
            <span>All Live Jobs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Job Feed Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : paginatedJobs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center space-y-3">
          <Briefcase className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            No active openings currently match this filter
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try exploring our primary India, Worldwide, and Remote tabs or check related engineering categories below.
          </p>
          <div className="pt-2">
            <Link to="/jobs/india" className="inline-flex items-center space-x-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700">
              <span>Browse All Open Jobs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center space-x-3 pt-4">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => {
                  setCurrentPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => {
                  setCurrentPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {/* Role Market Intelligence & Interview Prep Guide */}
      {editorialInsights && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              2026 Hiring Intelligence • {resolved.shortLabel}
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              Compensation, Interview Rounds &amp; Application Strategy
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
              <span className="font-bold text-slate-900 dark:text-white block">Typical Compensation Band</span>
              <p className="text-blue-700 dark:text-blue-300 font-semibold">{editorialInsights.salaryRange}</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
              <span className="font-bold text-slate-900 dark:text-white block">Core Screening &amp; Interview Focus</span>
              <p className="text-slate-600 dark:text-slate-300">{editorialInsights.interviewFocus}</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
              <span className="font-bold text-slate-900 dark:text-white block">Shortlisting Tip</span>
              <p className="text-slate-600 dark:text-slate-300">{editorialInsights.hiringTip}</p>
            </div>
          </div>

          {editorialInsights.faqs?.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
              {editorialInsights.faqs.map((item, idx) => (
                <div key={idx} className="space-y-1">
                  <h3 className="font-bold text-slate-900 dark:text-white">{item.q}</h3>
                  <p className="text-slate-600 dark:text-slate-400">{item.a}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Related Categories & Editorial Guide Internal Links */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Related Engineering Categories &amp; Career Guides
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly to verified role hubs, city feeds, and preparation roadmaps
            </p>
          </div>
          {resolved.relatedGuideSlug && (
            <Link
              to={`/career-guides/${resolved.relatedGuideSlug}`}
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{resolved.relatedGuideTitle}</span>
            </Link>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {relatedCategories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/jobs/${cat.slug}`}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              {cat.shortLabel}
            </Link>
          ))}
          <Link
            to="/jobs/remote"
            className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
          >
            Remote Jobs Worldwide
          </Link>
          <Link
            to="/salary-benchmark"
            className="px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-xs font-bold text-blue-700 dark:text-blue-300 hover:underline"
          >
            2026 Salary Benchmarks
          </Link>
        </div>
      </section>
    </div>
  );
}
