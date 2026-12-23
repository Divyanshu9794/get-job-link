import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Radio,
  Target,
  FileText,
  Sparkles,
  Briefcase,
  ArrowRight,
  GraduationCap,
  Globe,
  BookOpen,
  Users,
  Mail,
  ShieldCheck,
  ExternalLink,
  Clock,
  Lock,
  TrendingUp,
} from "lucide-react";
import { processHiringRadarData } from "../../utils/hiringRadarAnalytics";
import {
  getCompanyColor,
  getCompanyInitials,
  isRemoteJob,
  matchesExperienceFilter,
} from "../../utils/jobClassification";
import { CAREER_GUIDES } from "../../data/careerGuidesData";

/**
 * Modular GetJobLink 2.0 Homepage Sections.
 * Every metric, company, skill, and job card is derived strictly from real loaded jobs.
 */
export default function HomepageSections({
  jobs = [],
  currentUser,
  onOpenDigestModal,
  onLogin,
}) {
  const insights = useMemo(() => {
    const safeJobs = Array.isArray(jobs) ? jobs : [];
    const radar = processHiringRadarData(safeJobs);
    const topCompanies = (radar.risingCompanies || radar.companies || []).slice(0, 6);
    const fresherJobs = safeJobs
      .filter((j) => matchesExperienceFilter(j.experience, "fresher"))
      .slice(0, 4);
    const remoteJobs = safeJobs.filter((j) => isRemoteJob(j)).slice(0, 4);
    return {
      topCompanies,
      fresherJobs,
      remoteJobs,
      topSkills: (radar.topSkills || []).slice(0, 8),
    };
  }, [jobs]);

  const featuredGuides = useMemo(() => (CAREER_GUIDES || []).slice(0, 3), []);

  const intelligenceCards = [
    {
      title: "Job Match Score",
      desc: "Explainable skill, experience, and location compatibility against real job descriptions.",
      to: "/career-companion?tab=jobfit",
      icon: Sparkles,
      accent: "from-blue-600 to-indigo-600",
    },
    {
      title: "Skill Gap Analyzer",
      desc: "Identify missing technologies for your target role with ordered learning steps.",
      to: "/career-companion?tab=roadmap",
      icon: Target,
      accent: "from-violet-600 to-purple-600",
    },
    {
      title: "Resume Intelligence",
      desc: "Build ATS-friendly resumes and check real keyword alignment against any JD.",
      to: "/ats-checker",
      icon: FileText,
      accent: "from-cyan-600 to-blue-600",
    },
    {
      title: "Application Tracker",
      desc: "Track saved, applied, interview, and offer stages privately in one dashboard.",
      to: "/career-companion?tab=tracker",
      icon: Briefcase,
      accent: "from-emerald-600 to-teal-600",
    },
  ];

  return (
    <div className="space-y-12 mt-12">
      {/* SECTION D: Hiring Radar Snapshot */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1.5">
              <Radio className="w-3.5 h-3.5" /> Hiring Radar
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Companies Actively Hiring Right Now
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Calculated directly from published, non-expired listings on GetJobLink.
            </p>
          </div>
          <Link
            to="/hiring-radar"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
          >
            Open Full Hiring Radar <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {insights.topCompanies.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {insights.topCompanies.map((c) => {
              const colors = getCompanyColor(c.companyName);
              return (
                <Link
                  key={c.slug || c.companyName}
                  to={`/companies/${c.slug || encodeURIComponent(c.companyName.toLowerCase().replace(/\s+/g, "-"))}`}
                  className="group flex items-center gap-3.5 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 hover:border-blue-300 dark:hover:border-blue-700 transition-all"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${colors.bg} ${colors.text}`}
                  >
                    {getCompanyInitials(c.companyName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                      {c.companyName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {c.activeJobsCount} active {c.activeJobsCount === 1 ? "opening" : "openings"}
                    </p>
                  </div>
                  <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Loading live company hiring signals...
          </p>
        )}
      </section>

      {/* SECTION E: Career Intelligence Suite */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400 mb-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Career Intelligence
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Go Beyond Browsing Jobs
            </h2>
          </div>
          <Link
            to="/career-companion"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline shrink-0"
          >
            Launch Career Companion <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {intelligenceCards.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                to={item.to}
                className="group relative rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-blue-300 dark:hover:border-blue-700 hover:-translate-y-0.5 hover:shadow-md transition-all"
              >
                <div
                  className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.accent} text-white flex items-center justify-center shadow-sm mb-3.5`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white mb-1.5 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
                  {item.desc}
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                  Open tool <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* SECTIONS F & G: Fresher Opportunities + Remote Jobs */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              Fresher Opportunities
            </h2>
            <Link
              to="/jobs/india?exp=fresher"
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="space-y-2.5">
            {insights.fresherJobs.length > 0 ? (
              insights.fresherJobs.map((j) => (
                <Link
                  key={j.id}
                  to={`/job/${j.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-violet-300 dark:hover:border-violet-700 bg-slate-50/70 dark:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{j.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {j.company} · {j.location || "India"}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </Link>
              ))
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Explore the latest fresher roles in the job feed above.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              Verified Remote Jobs
            </h2>
            <Link
              to="/jobs/remote"
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="space-y-2.5">
            {insights.remoteJobs.length > 0 ? (
              insights.remoteJobs.map((j) => (
                <Link
                  key={j.id}
                  to={`/job/${j.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-cyan-300 dark:hover:border-cyan-700 bg-slate-50/70 dark:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{j.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {j.company} · Remote
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </Link>
              ))
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Browse distributed remote positions on the Remote tab.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* SECTIONS H & I: Developer Career Hub + Community */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Developer Career Hub
            </h2>
            <Link
              to="/career-guides"
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              All guides →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {featuredGuides.map((g) => (
              <Link
                key={g.slug}
                to={`/career-guides/${g.slug}`}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
                  {g.category || "Career Guide"}
                </p>
                <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                  {g.title}
                </p>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-6 flex flex-col justify-between shadow-md">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300 mb-2">
              <Users className="w-3.5 h-3.5" /> Community
            </span>
            <h2 className="text-lg font-black leading-snug mb-2">
              Interview Experiences &amp; Peer Advice
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Learn from real discussions shared by engineers and candidates preparing for technical interviews.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/community"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 transition-colors"
            >
              Visit Community <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION J: Daily / Weekly Email Subscription */}
      <section className="rounded-3xl gjl-hero-surface text-white p-6 sm:p-10 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 gjl-hero-grid opacity-60" aria-hidden="true" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-2">
              <Mail className="w-3.5 h-3.5" /> Daily &amp; Weekly Job Digest
            </span>
            <h2 className="text-xl sm:text-3xl font-black tracking-tight mb-2">
              Never Miss a Relevant Opening
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed">
              Get verified fresher, remote, and role-matched tech jobs delivered to your inbox with 1-click unsubscribe. Zero spam, ever.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            {onOpenDigestModal ? (
              <button
                type="button"
                onClick={onOpenDigestModal}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
              >
                <Mail className="w-4 h-4" /> Subscribe Free
              </button>
            ) : (
              <Link
                to="/alerts"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/30 transition-all"
              >
                <Mail className="w-4 h-4" /> Manage Job Alerts
              </Link>
            )}
            {!currentUser && onLogin && (
              <button
                type="button"
                onClick={onLogin}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl gjl-glass hover:bg-white/15 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer"
              >
                Create Profile
              </button>
            )}
          </div>
        </div>
      </section>

      {/* SECTION K: Trust & Transparency */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: ExternalLink,
              title: "Direct Employer Links",
              desc: "Apply buttons route straight to official company career portals and ATS pages.",
            },
            {
              icon: Clock,
              title: "Expired Listing Policy",
              desc: "Closed or past-deadline roles are automatically filtered out from active discovery.",
            },
            {
              icon: Lock,
              title: "Private Candidate Data",
              desc: "Resumes, saved jobs, and tracker notes are isolated per user with owner-only security rules.",
            },
            {
              icon: ShieldCheck,
              title: "100% Free for Candidates",
              desc: "No hidden fees, no forced sign-in for browsing, and zero fake statistics.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-900 dark:text-white mb-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
