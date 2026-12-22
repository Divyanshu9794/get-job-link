import {
  Activity,
  ArrowUpRight,
  BellRing,
  Bookmark,
  Briefcase,
  Building2,
  Clock,
  Compass,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Globe,
  MapPin,
  MousePointerClick,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
  AlertCircle,
} from "lucide-react";

function formatNumber(val, configured, loading) {
  if (loading) return "...";
  if (!configured || typeof val !== "number") return "—";
  return val.toLocaleString();
}

function formatPercent(val, configured, loading) {
  if (loading) return "...";
  if (!configured || typeof val !== "number") return "—";
  return `${(val * 100).toFixed(1)}%`;
}

function formatDuration(sec, configured, loading) {
  if (loading) return "...";
  if (!configured || typeof sec !== "number") return "—";
  const s = Math.round(sec);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

export default function AdminGa4AnalyticsPanel({
  analyticsData,
  loadingAnalytics,
  analyticsRange,
  setAnalyticsRange,
  onRefresh,
  totalUsersCount,
  stats,
}) {
  const configured = Boolean(analyticsData?.configured);
  const metrics = analyticsData?.metrics || {};
  const engagement = analyticsData?.productEngagement || {};
  const acquisition = analyticsData?.acquisition || [];
  const jobPerf = analyticsData?.jobPerformance || {};
  const retention = analyticsData?.retention || {};
  const trends = analyticsData?.trends || [];
  const topPages = analyticsData?.topPages || [];
  const topJobs = analyticsData?.topJobs || [];

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Google Analytics 4 &amp; Conversion Intelligence
            </h2>
            <span className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase">
              Property: 543069695
            </span>
            <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold px-2 py-0.5 rounded-md">
              G-7LPCET02EM
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Acquisition channels, job discovery funnel, company apply intent, product engagement, and user retention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
            {[
              { id: "today", label: "Today" },
              { id: "7days", label: "7 Days" },
              { id: "30days", label: "30 Days" },
              { id: "ytd", label: "Year to Date" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setAnalyticsRange(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  analyticsRange === tab.id
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={onRefresh}
            disabled={loadingAnalytics}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            title="Refresh GA4 Data"
          >
            <RotateCcw className={`w-4 h-4 ${loadingAnalytics ? "animate-spin text-blue-600" : ""}`} />
          </button>

          <a
            href="https://analytics.google.com/analytics/web/#/a302626524p543069695/realtime/overview"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all shadow-xs"
          >
            <span>Live Realtime</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* API Configuration Banner when GA4 Data API is unavailable */}
      {analyticsData && !configured && (
        <div className="bg-gradient-to-r from-amber-950/80 via-slate-900 to-indigo-950/80 border border-amber-500/30 rounded-3xl p-6 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center space-x-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
              </span>
              <span className="font-bold text-sm text-emerald-300">
                GA4 Data API Unavailable in This Environment
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Client tracking is active for <strong>G-7LPCET02EM</strong> (Property{" "}
              <strong>543069695</strong>). To view server-side GA4 metrics in this dashboard,
              configure the service account key with Viewer access and deploy{" "}
              <code className="text-amber-300">getGA4Analytics</code> on Firebase Blaze (or run{" "}
              <code className="text-amber-300">vite dev</code> with{" "}
              <code className="text-amber-300">functions/service-account.json</code>).
            </p>
            {analyticsData?.error && (
              <p className="text-[11px] text-amber-300/90 font-mono">
                Detail: {analyticsData.error}
              </p>
            )}
          </div>

          <a
            href="https://analytics.google.com/analytics/web/#/a302626524p543069695/realtime/overview"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all"
          >
            <span>Open Google Analytics</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Real-time Platform Database Telemetry */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
              <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>GetJobLink Database Telemetry (Live Platform State)</span>
            </h3>
            <p className="text-xs text-slate-400">
              Direct database records synchronized from Firestore.
            </p>
          </div>
          <span className="self-start sm:self-auto bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase">
            Active Firestore Sync
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Registered Users
            </span>
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {totalUsersCount.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Firebase Auth accounts</span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Total Indexed Jobs
            </span>
            <span className="text-2xl font-black text-blue-600 dark:text-blue-400">
              {stats.total.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Catalog listings</span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Active Openings
            </span>
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {stats.active.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Valid employer links</span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Added Today
            </span>
            <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
              {stats.todayCount}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Today&apos;s new jobs</span>
          </div>
        </div>
      </div>

      {/* 1. Overall Performance */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
          Overall Performance
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Active Users",
              value: formatNumber(metrics.activeUsers, configured, loadingAnalytics),
              sub: configured ? `${formatNumber(metrics.newUsers, configured, loadingAnalytics)} new users` : "Pending API credential",
              icon: Activity,
              accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60",
            },
            {
              label: "Sessions",
              value: formatNumber(metrics.sessions, configured, loadingAnalytics),
              sub: configured ? `${formatNumber(metrics.engagedSessions, configured, loadingAnalytics)} engaged` : "Pending API credential",
              icon: Compass,
              accent: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60",
            },
            {
              label: "Engagement Rate",
              value: formatPercent(metrics.engagementRate, configured, loadingAnalytics),
              sub: configured ? `Avg duration ${formatDuration(metrics.averageSessionDurationSec, configured, loadingAnalytics)}` : "Pending API credential",
              icon: TrendingUp,
              accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60",
            },
            {
              label: "Apply Clicks (click_apply)",
              value: formatNumber(metrics.applyButtonClicks, configured, loadingAnalytics),
              sub: configured ? `${formatNumber(metrics.jobDetailPageViews, configured, loadingAnalytics)} detail views` : "Pending API credential",
              icon: MousePointerClick,
              accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60",
            },
            {
              label: "New Users",
              value: formatNumber(metrics.newUsers, configured, loadingAnalytics),
              sub: configured ? `${formatNumber(metrics.totalUsers, configured, loadingAnalytics)} total users` : "Pending API credential",
              icon: Users,
              accent: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60",
            },
            {
              label: "Page Views",
              value: formatNumber(metrics.totalPageViews, configured, loadingAnalytics),
              sub: configured ? `${formatNumber(metrics.eventCount, configured, loadingAnalytics)} total events` : "Pending API credential",
              icon: Eye,
              accent: "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60",
            },
            {
              label: "Engaged Sessions",
              value: formatNumber(metrics.engagedSessions, configured, loadingAnalytics),
              sub: configured ? "Sessions >= 10s or key event" : "Pending API credential",
              icon: Clock,
              accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60",
            },
            {
              label: "Job Detail Views",
              value: formatNumber(metrics.jobDetailPageViews, configured, loadingAnalytics),
              sub: configured ? "view_job_detail impressions" : "Pending API credential",
              icon: Briefcase,
              accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs flex items-center justify-between"
              >
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    {card.label}
                  </span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white">
                    {card.value}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">{card.sub}</span>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Acquisition & Source-wise Apply Clicks */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
            <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Traffic Acquisition &amp; Source-Wise Apply Clicks</span>
          </h3>
          <span className="text-[11px] text-slate-400 uppercase font-semibold">
            {analyticsRange}
          </span>
        </div>

        {acquisition.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs text-left">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <th className="py-2 pr-4">Channel</th>
                  <th className="py-2 px-3 text-right">Sessions</th>
                  <th className="py-2 px-3 text-right">Users</th>
                  <th className="py-2 px-3 text-right">Engaged</th>
                  <th className="py-2 px-3 text-right">Engagement</th>
                  <th className="py-2 pl-3 text-right">Apply Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {acquisition.map((row) => (
                  <tr key={row.channel}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-800 dark:text-slate-200">
                      {row.channel}
                    </td>
                    <td className="py-2.5 px-3 text-right">{row.sessions.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right">{row.users.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right">{row.engagedSessions.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right">
                      {(row.engagementRate * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pl-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                      {row.applyClicks.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-400">
            {configured
              ? "No acquisition channel rows recorded in this date range."
              : "Connect GA4 Data API credentials to view channel-level sessions and Apply clicks."}
          </div>
        )}
      </section>

      {/* 3. Job & Company Performance */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Job &amp; Company Performance
          </h3>
          {configured && jobPerf.customDimensionsAvailable === false && (
            <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Custom dimensions pending in GA4 Admin</span>
            </span>
          )}
        </div>

        {configured && jobPerf.customDimensionsAvailable === false && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-bold">
              Job/Company breakdown unavailable until GA4 Custom Dimensions are registered
            </p>
            <p className="leading-relaxed">
              In GA4 Admin &rarr; Data display &rarr; Custom definitions, create event-scoped custom dimensions for{" "}
              <code>job_id</code>, <code>job_title</code>, <code>company_name</code>,{" "}
              <code>job_location</code>, and <code>job_category</code>. Once GA4 collects data with those
              dimensions, most applied jobs, top companies, locations, categories, and apply-click rates populate automatically.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Most Applied Jobs & Apply-Click Rate */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                <MousePointerClick className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Most Applied-To Jobs &amp; Apply Rate</span>
              </h4>
            </div>

            {jobPerf.topAppliedJobs?.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {jobPerf.topAppliedJobs.map((j) => (
                  <div
                    key={`${j.jobId}-${j.companyName}`}
                    className="flex items-center justify-between gap-3 text-xs py-2 border-b border-slate-50 dark:border-slate-800 last:border-0"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">
                        {j.jobTitle || j.jobId}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {j.companyName || "Unknown company"} &bull; {j.jobId}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 block">
                        {j.applyClicks} applies
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {j.applyClickRate !== null ? `${j.applyClickRate}% CTR` : `${j.users} users`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                {configured
                  ? "No custom-dimension apply click records available yet for this range."
                  : "Pending GA4 Data API configuration."}
              </div>
            )}
          </div>

          {/* Most Viewed Jobs (via pagePath) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Most Viewed Jobs (/job/ paths)</span>
              </h4>
            </div>

            {topJobs.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {topJobs.map((j, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs py-2 border-b border-slate-50 dark:border-slate-800 last:border-0"
                  >
                    <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-xs">
                      {j.jobPath}
                    </span>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {j.views.toLocaleString()} views
                      </span>
                      {typeof j.users === "number" && (
                        <span className="text-[10px] text-slate-400">{j.users} users</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                {configured ? "No /job/ page views recorded in this range." : "Pending GA4 Data API configuration."}
              </div>
            )}
          </div>

          {/* Top Companies by Apply Clicks */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Top Companies by Apply Clicks</span>
              </h4>
            </div>
            {jobPerf.topCompanies?.length > 0 ? (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {jobPerf.topCompanies.map((c) => (
                  <div
                    key={c.companyName}
                    className="flex items-center justify-between text-xs py-2 border-b border-slate-50 dark:border-slate-800 last:border-0"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {c.companyName}
                    </span>
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                      {c.applyClicks} applies ({c.users} users)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                {configured ? "Awaiting company_name custom dimension data." : "Pending GA4 Data API configuration."}
              </div>
            )}
          </div>

          {/* Top Locations & Categories by Apply Clicks */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Top Locations &amp; Categories by Apply Clicks</span>
              </h4>
            </div>
            {jobPerf.topLocations?.length > 0 || jobPerf.topCategories?.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase text-slate-400 block">
                    Locations
                  </span>
                  {(jobPerf.topLocations || []).map((loc) => (
                    <div key={loc.location} className="flex items-center justify-between py-1">
                      <span className="text-slate-700 dark:text-slate-300 truncate pr-2">
                        {loc.location}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {loc.applyClicks}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase text-slate-400 block">
                    Categories
                  </span>
                  {(jobPerf.topCategories || []).map((cat) => (
                    <div key={cat.category} className="flex items-center justify-between py-1">
                      <span className="text-slate-700 dark:text-slate-300 truncate pr-2">
                        {cat.category}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {cat.applyClicks}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                {configured
                  ? "Awaiting job_location and job_category custom dimension data."
                  : "Pending GA4 Data API configuration."}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Product Engagement */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
          Product Engagement
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: "Job Searches", val: engagement.jobSearches, icon: Search },
            { label: "Filter Usage", val: engagement.filterUsage, icon: Filter },
            { label: "Saved Jobs", val: engagement.savedJobs, icon: Bookmark },
            { label: "Resume Uploads", val: engagement.resumeUploads, icon: Upload },
            { label: "ATS Checker", val: engagement.atsCheckerUsage, icon: Sparkles },
            { label: "Resume Builder", val: engagement.resumeBuilderUsage, icon: FileText },
            { label: "Job Alerts", val: engagement.jobAlertSubscriptions, icon: BellRing },
            { label: "Job Shares", val: engagement.shares, icon: Share2 },
            { label: "Return to Job", val: engagement.returnToJob, icon: RotateCcw },
            { label: "Sign Ups", val: engagement.signUps, icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-2xs"
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    {item.label}
                  </span>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-xl font-black text-slate-900 dark:text-white">
                  {formatNumber(item.val, configured, loadingAnalytics)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Retention, Daily Trends & Top Visited Pages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Retention */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>User Retention</span>
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">DAU</span>
              <span className="text-lg font-black text-slate-900 dark:text-white">
                {retention?.cohorts?.available
                  ? formatNumber(retention.cohorts.dau, configured, loadingAnalytics)
                  : "—"}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">WAU</span>
              <span className="text-lg font-black text-slate-900 dark:text-white">
                {retention?.cohorts?.available
                  ? formatNumber(retention.cohorts.wau, configured, loadingAnalytics)
                  : "—"}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">MAU</span>
              <span className="text-lg font-black text-slate-900 dark:text-white">
                {retention?.cohorts?.available
                  ? formatNumber(retention.cohorts.mau, configured, loadingAnalytics)
                  : "—"}
              </span>
            </div>
          </div>

          {retention?.newVsReturning?.length > 0 ? (
            <div className="space-y-2 pt-2">
              <span className="text-[11px] font-bold uppercase text-slate-400 block">
                New vs Returning
              </span>
              {retention.newVsReturning.map((seg) => (
                <div
                  key={seg.segment}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50 dark:border-slate-800 last:border-0"
                >
                  <span className="font-semibold capitalize text-slate-700 dark:text-slate-300">
                    {seg.segment}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {seg.activeUsers.toLocaleString()} users &bull; {seg.sessions.toLocaleString()} sessions
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-4 text-center text-xs text-slate-400">
              {configured ? "No retention segment data available." : "Pending GA4 Data API configuration."}
            </div>
          )}
        </div>

        {/* Daily Trends */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
              <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Daily Trends</span>
            </h3>
            <span className="text-[11px] text-slate-400 uppercase font-semibold">
              {analyticsRange}
            </span>
          </div>

          {trends.length > 0 ? (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {trends.map((t, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-2 border-b border-slate-50 dark:border-slate-800 last:border-0"
                >
                  <span className="font-medium text-slate-700 dark:text-slate-300">{t.date}</span>
                  <div className="flex items-center space-x-3">
                    <span className="text-slate-500 dark:text-slate-400">{t.activeUsers} users</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {t.pageViews} views
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              Trend data points will display here when GA4 Data API responses are received.
            </div>
          )}
        </div>

        {/* Top Visited Pages */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
              <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Top Visited Pages</span>
            </h3>
          </div>

          {topPages.length > 0 ? (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {topPages.map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50 dark:border-slate-800 last:border-0"
                >
                  <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                    {p.pagePath}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">{p.views} views</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              Top pages will appear here when GA4 Data API responses are received.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
