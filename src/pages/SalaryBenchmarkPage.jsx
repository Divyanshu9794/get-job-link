import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  DollarSign,
  TrendingUp,
  Award,
  CheckCircle2,
  AlertCircle,
  Search,
  ExternalLink,
  ChevronRight,
  Filter,
  Layers,
  Code2,
  Sparkles,
  Briefcase
} from "lucide-react";
import SEO from "../components/SEO";
import { BENCHMARK_ROLES } from "../data/salaryBenchmarkData";
import { buildBreadcrumbJsonLd } from "../utils/seoHelpers";

export default function SalaryBenchmarkPage() {
  const [selectedRoleId, setSelectedRoleId] = useState("sde-fresher");
  const [selectedExperience, setSelectedExperience] = useState("0-1");
  const [selectedMarket, setSelectedMarket] = useState("tier1"); // tier1, tier2, remote
  const [checkedKeywords, setCheckedKeywords] = useState(new Set());

  const currentRole = useMemo(() => {
    return BENCHMARK_ROLES.find((r) => r.id === selectedRoleId) || BENCHMARK_ROLES[0];
  }, [selectedRoleId]);

  const availableExpLevels = useMemo(() => {
    return Object.keys(currentRole.levels);
  }, [currentRole]);

  // Handle active exp level fallback
  const activeExpLevel = availableExpLevels.includes(selectedExperience)
    ? selectedExperience
    : availableExpLevels[0];

  const currentCompensation = useMemo(() => {
    const levelData = currentRole.levels[activeExpLevel];
    if (!levelData) return null;
    return levelData[selectedMarket] || levelData.tier1;
  }, [currentRole, activeExpLevel, selectedMarket]);

  const toggleKeyword = (kwName) => {
    setCheckedKeywords((prev) => {
      const next = new Set(prev);
      if (next.has(kwName)) {
        next.delete(kwName);
      } else {
        next.add(kwName);
      }
      return next;
    });
  };

  const atsScore = useMemo(() => {
    if (!currentRole.topKeywords.length) return 0;
    const matches = currentRole.topKeywords.filter((k) => checkedKeywords.has(k.name)).length;
    return Math.round((matches / currentRole.topKeywords.length) * 100);
  }, [currentRole, checkedKeywords]);

  const benchmarkJsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@graph": [
        buildBreadcrumbJsonLd([
          { name: "Home", url: "/" },
          { name: "Salary Benchmarks 2026", url: "/salary-benchmark" },
        ]),
        {
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "How are GetJobLink 2026 tech salary percentiles calculated?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Benchmark percentiles (P25, P50, P75, P90) represent indicative market ranges curated from public software engineering compensation bands, startup equity ranges, GCC pay scales, and direct remote listings across India and global markets.",
              },
            },
            {
              "@type": "Question",
              name: "How does the ATS keyword checklist improve callback rates?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Modern applicant tracking systems such as Greenhouse, Lever, and Workday filter and rank engineering resumes against role-specific technical terms. Including verified architecture and stack terms in experience bullets improves alignment with recruiter queries.",
              },
            },
          ],
        },
      ],
    }),
    []
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <SEO
        title="Tech Salary Benchmarks & ATS Keywords 2026 (India & Remote)"
        description="Compare 2026 software engineer salary ranges (P25-P90) across Indian startups, GCCs & remote roles plus top ATS keywords to boost resume score."
        canonicalUrl="/salary-benchmark"
        jsonLd={benchmarkJsonLd}
      />

      {/* Header Banner */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-10 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mb-4 font-medium">
            <Link to="/" className="hover:text-blue-600 dark:hover:text-blue-400">Home</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-slate-900 dark:text-white font-semibold">Compensation & ATS Benchmarks</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Proprietary Tech Market Intelligence • 2026 Edition</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                Tech Salary & <span className="text-blue-600 dark:text-blue-400">ATS Keyword Benchmark</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Compare real offer percentiles (P25 to P90) across Indian startups, MNC tech centers, and remote jobs. Test your resume against the exact 10 keywords ATS scanners filter for in this role.
              </p>
            </div>

            {/* Quick Metrics Badge */}
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex items-center space-x-4 shrink-0">
              <div className="p-3 bg-blue-600 text-white rounded-xl shadow-xs">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Market Coverage</div>
                <div className="text-lg font-black text-slate-900 dark:text-white">India &amp; Global Remote</div>
                <div className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">Indicative 2026 Market Ranges</div>
              </div>
            </div>
          </div>

          {/* Role Selector Tabs */}
          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
            {BENCHMARK_ROLES.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => {
                  setSelectedRoleId(role.id);
                  setCheckedKeywords(new Set());
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 flex items-center space-x-1.5 ${
                  selectedRoleId === role.id
                    ? "bg-blue-600 text-white font-bold shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{role.title}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Benchmarking Dashboard */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        
        {/* Filter Controls Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Filters:</span>
            </span>

            {/* Experience Level Selector */}
            <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {availableExpLevels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedExperience(lvl)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeExpLevel === lvl
                      ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {lvl} Yrs Exp
                </button>
              ))}
            </div>

            {/* Market Tier Selector */}
            <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedMarket("tier1")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  selectedMarket === "tier1"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Tier-1 Startups
              </button>
              <button
                type="button"
                onClick={() => setSelectedMarket("tier2")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  selectedMarket === "tier2"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                MNC / GCC Tech Centers
              </button>
              <button
                type="button"
                onClick={() => setSelectedMarket("remote")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  selectedMarket === "remote"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Global Remote (USD)
              </button>
            </div>
          </div>

          <Link
            to={`/career-guides/${currentRole.recommendedGuide}`}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <span>Read full preparation guide</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Compensation Percentiles Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span>Market Compensation Percentiles</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Annual Total Compensation (Base + Guaranteed Allowances + ESOPs/RSUs amortized per year).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* P25 Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs relative overflow-hidden">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                25th Percentile (P25)
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-700 dark:text-slate-200 mb-2">
                {currentCompensation?.p25 || "N/A"}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Standard baseline entry offer across mid-stage firms with standard annual bonus.
              </p>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                25% of engineers earn less
              </div>
            </div>

            {/* P50 Median Card (Highlighted) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-blue-500 dark:border-blue-500 p-5 shadow-md relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-bl-lg">
                Market Median
              </div>
              <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-1">
                50th Percentile (P50)
              </div>
              <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 mb-2">
                {currentCompensation?.p50 || "N/A"}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                True market equilibrium. Average competent engineer with solid technical assessment performance.
              </p>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                Base: {currentCompensation?.base || "N/A"}
              </div>
            </div>

            {/* P75 Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs relative overflow-hidden">
              <div className="text-[11px] font-bold text-indigo-500 uppercase tracking-wider mb-1">
                75th Percentile (P75)
              </div>
              <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 mb-2">
                {currentCompensation?.p75 || "N/A"}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Strong performers with multiple competing offers, clean system design, and production track records.
              </p>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                Top 25% bracket
              </div>
            </div>

            {/* P90 Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs relative overflow-hidden">
              <div className="text-[11px] font-bold text-amber-500 uppercase tracking-wider mb-1">
                90th Percentile (P90)
              </div>
              <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 mb-2">
                {currentCompensation?.p90 || "N/A"}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Elite compensation bands paid by top tier fintechs, AI labs, and high-margin product unicorn scale-ups.
              </p>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                Stock/Bonus: {currentCompensation?.stock || "N/A"}
              </div>
            </div>
          </div>
        </section>

        {/* ATS Keyword Scanner & Alignment Engine */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                <Layers className="w-3.5 h-3.5" />
                <span>Applicant Tracking System (ATS) Keyword Radar</span>
              </div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                Top 10 Mandatory Keywords for {currentRole.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Check off every keyword currently present in your resume. Modern ATS algorithms (Taleo, Greenhouse, Lever) scan for these exact semantic patterns.
              </p>
            </div>

            {/* Interactive ATS Score Meter */}
            <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 min-w-[240px] shrink-0 text-center">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                Your ATS Keyword Alignment
              </div>
              <div className="text-3xl font-black text-slate-900 dark:text-white mb-2">
                {atsScore}%
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden mb-2">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    atsScore >= 70 ? "bg-emerald-500" : atsScore >= 40 ? "bg-amber-500" : "bg-red-500"
                  }`}
                  style={{ width: `${atsScore}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {atsScore >= 80 ? (
                  <span className="text-emerald-600 dark:text-emerald-400 flex items-center justify-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>High Recruiter Screening Pass Rate</span>
                  </span>
                ) : atsScore >= 50 ? (
                  <span className="text-amber-600 dark:text-amber-400 flex items-center justify-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Moderate Pass Rate • Add 3+ Keywords</span>
                  </span>
                ) : (
                  <span className="text-red-500 flex items-center justify-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>High Risk of Automated Rejection</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Checklist Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-6">
            {currentRole.topKeywords.map((kw) => {
              const isChecked = checkedKeywords.has(kw.name);
              return (
                <div
                  key={kw.name}
                  onClick={() => toggleKeyword(kw.name)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer select-none flex items-start space-x-3 ${
                    isChecked
                      ? "bg-blue-50/50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800"
                      : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center mt-0.5 shrink-0 transition-colors ${
                      isChecked
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                    }`}
                  >
                    {isChecked && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {kw.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${
                          kw.importance === "Critical"
                            ? "bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900"
                            : kw.importance === "High"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {kw.importance}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal">
                      {kw.reason}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Direct ATS Checker Callout */}
          <div className="mt-8 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <Award className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <div className="text-xs text-blue-900 dark:text-blue-200">
                Want a complete algorithmic audit of your PDF resume formatting, bullet points, and section layout?
              </div>
            </div>
            <Link
              to="/ats-checker"
              className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-colors shrink-0"
            >
              <span>Launch Free ATS Resume Evaluator</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* Technical Assessment & OA Radar */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2 flex items-center space-x-2">
              <Code2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Online Assessment (OA) Core Focus</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Real interview screening topics prioritized by tech hiring managers for this specific specialization:
            </p>
            <ul className="space-y-2.5">
              {currentRole.interviewFocus.map((item, idx) => (
                <li key={idx} className="flex items-start space-x-2.5 text-xs text-slate-700 dark:text-slate-300">
                  <span className="w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold flex items-center justify-center text-[11px] shrink-0">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2 flex items-center space-x-2">
                <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Active Verified Job Openings</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Explore currently active, 100% verified openings matching the compensation criteria and tech stack of {currentRole.title}.
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span>Target Stack:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{currentRole.category}</span>
                </div>
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span>Direct Application:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">100% Zero-Spam Direct Links</span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <Link
                to={`/jobs/${currentRole.jobCategorySlug}`}
                className="w-full inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-colors"
              >
                <Search className="w-4 h-4" />
                <span>Search {currentRole.title} Jobs on GetJobLink</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Transparent Methodology & Salary FAQ */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Benchmark Methodology &amp; Compensation FAQ
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                How are these salary percentiles sourced?
              </h3>
              <p>
                P25, P50, P75, and P90 bands are indicative reference ranges synthesized from disclosed salary listings, public engineering leveling frameworks, and market compensation bands across Tier-1 Indian startups, GCCs, and international remote roles. Actual offers vary by company stage, equity liquidity, and interview calibration.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                How do ATS keywords affect screening?
              </h3>
              <p>
                Enterprise ATS workflows match engineering requisitions against concrete technical terminology rather than generic adjectives. Pair role-appropriate keywords from the checklist above with measurable latency, throughput, or reliability metrics before applying on{" "}
                <Link to="/jobs/software-engineer" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
                  verified open roles
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

      </main>
    </div>
  );
}
