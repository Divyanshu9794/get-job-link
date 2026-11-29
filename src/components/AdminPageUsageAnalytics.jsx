import { useState, useEffect, useMemo, useCallback } from "react";
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
} from "firebase/firestore";
import {
  Users,
  Sparkles,
  FileText,
  CheckCircle2,
  QrCode,
  Map,
  Radio,
  Trophy,
  Zap,
  Package,
  TrendingUp,
  Building2,
  FolderGit2,
  Swords,
  Dna,
  Key,
  Bell,
  Briefcase,
  Search,
  Download,
  RefreshCw,
  Clock,
  Eye,
  Copy,
  Check,
  Layers,
  Globe,
  User,
  Laptop,
} from "lucide-react";
import { db } from "../firebase";
import { PAGE_REGISTRY } from "../utils/pageUsageTracker";
import { ADMIN_EMAILS } from "../context/AuthContext";

// Icon resolver helper for registry icons
function renderPageIcon(iconName, className = "w-4 h-4") {
  switch (iconName) {
    case "Sparkles":
      return <Sparkles className={className} />;
    case "FileText":
      return <FileText className={className} />;
    case "CheckCircle2":
      return <CheckCircle2 className={className} />;
    case "QrCode":
      return <QrCode className={className} />;
    case "Map":
      return <Map className={className} />;
    case "Radio":
      return <Radio className={className} />;
    case "Trophy":
      return <Trophy className={className} />;
    case "Zap":
      return <Zap className={className} />;
    case "Package":
      return <Package className={className} />;
    case "TrendingUp":
      return <TrendingUp className={className} />;
    case "Building2":
      return <Building2 className={className} />;
    case "Users":
      return <Users className={className} />;
    case "FolderGit2":
      return <FolderGit2 className={className} />;
    case "Swords":
      return <Swords className={className} />;
    case "Dna":
      return <Dna className={className} />;
    case "Key":
      return <Key className={className} />;
    case "Bell":
      return <Bell className={className} />;
    case "Globe":
      return <Globe className={className} />;
    case "Laptop":
      return <Laptop className={className} />;
    case "Layers":
      return <Layers className={className} />;
    case "User":
      return <User className={className} />;
    default:
      return <Briefcase className={className} />;
  }
}

export default function AdminPageUsageAnalytics({ showToast }) {
  const [users, setUsers] = useState([]);
  const [siteStats, setSiteStats] = useState({});
  const [recentLiveViews, setRecentLiveViews] = useState([]);
  const [fetchTimestamp, setFetchTimestamp] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & Search
  const [selectedPageKey, setSelectedPageKey] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("lastActive"); // "lastActive" | "totalVisits" | "email"
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);
  const [copiedEmail, setCopiedEmail] = useState("");

  // Load all user documents and page stats from Firestore
  const loadData = useCallback(async () => {
    try {
      // 1. Fetch all users from Firestore
      const usersSnap = await getDocs(collection(db, "users"));
      const userList = [];

      usersSnap.forEach((docSnap) => {
        const data = docSnap.data();
        const email = data.email || "";

        // Skip admin accounts — admin activity must never appear in user analytics
        if (email && ADMIN_EMAILS.some((ae) => ae.toLowerCase() === email.toLowerCase())) {
          return;
        }

        const displayName = data.displayName || (email ? email.split("@")[0] : "User");

        // Synthesize pageUsage map (including inferring from existing profile fields)
        const pageUsage = { ...(data.pageUsage || {}) };

        // Infer historical activity if explicit pageUsage not yet recorded
        if (data.defaultResume && !pageUsage["resume"]) {
          pageUsage["resume"] = {
            key: "resume",
            name: "Resume Builder",
            path: "/resume",
            count: 1,
            lastVisitedAt: data.defaultResume.updatedAt || data.updatedAt?.toMillis?.() || Date.now(),
          };
        }
        if (data.savedJobsCount > 0 && !pageUsage["jobs-india"]) {
          pageUsage["jobs-india"] = {
            key: "jobs-india",
            name: "Tech Jobs (India)",
            path: "/jobs/india",
            count: data.savedJobsCount,
            lastVisitedAt: data.updatedAt?.toMillis?.() || Date.now(),
          };
        }

        // Calculate total visits across all pages for this user
        let userTotalVisits = 0;
        let lastVisitTime = data.lastActiveAt || (data.updatedAt?.toMillis?.() ? data.updatedAt.toMillis() : 0);

        Object.values(pageUsage).forEach((p) => {
          userTotalVisits += p.count || 1;
          if (p.lastVisitedAt && p.lastVisitedAt > lastVisitTime) {
            lastVisitTime = p.lastVisitedAt;
          }
        });

        userList.push({
          uid: docSnap.id,
          email,
          displayName,
          photoURL: data.photoURL || "",
          createdAt: data.createdAt?.toMillis?.() ? data.createdAt.toMillis() : null,
          lastActiveAt: lastVisitTime,
          lastActivePage: data.lastActivePage || (Object.keys(pageUsage)[0] ? pageUsage[Object.keys(pageUsage)[0]].path : "/"),
          lastActivePageName: data.lastActivePageName || "Home",
          pageUsage,
          totalVisits: Math.max(userTotalVisits, 1),
        });
      });

      setUsers(userList);

      // 2. Fetch aggregate site page analytics
      try {
        const statsSnap = await getDocs(collection(db, "site_page_analytics"));
        const statsMap = {};
        statsSnap.forEach((d) => {
          statsMap[d.id] = d.data();
        });
        setSiteStats(statsMap);
      } catch (err) {
        console.warn("Could not read site_page_analytics:", err);
      }

      // 3. Fetch latest live audit logs from user_page_views
      try {
        const viewsQuery = query(
          collection(db, "user_page_views"),
          orderBy("timestamp", "desc"),
          limit(30)
        );
        const viewsSnap = await getDocs(viewsQuery);
        // Filter out admin emails from the live stream
        const filtered = viewsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((v) => !ADMIN_EMAILS.some((ae) => ae.toLowerCase() === (v.email || "").toLowerCase()));
        setRecentLiveViews(filtered);
      } catch (err) {
        console.warn("Could not read user_page_views:", err);
      }
    } catch (err) {
      console.error("Error loading user page analytics:", err);
      showToast?.("Failed to load user page analytics.", "error");
    } finally {
      setFetchTimestamp(Date.now());
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleCopyEmail = (email) => {
    if (!email) return;
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    showToast?.(`Copied ${email} to clipboard!`, "success");
    setTimeout(() => setCopiedEmail(""), 2000);
  };

  // Compute breakdown for every page in PAGE_REGISTRY
  const pageBreakdown = useMemo(() => {
    return PAGE_REGISTRY.map((reg) => {
      // Find all registered users who used this page
      const usersUsingThisPage = users.filter(
        (u) => u.pageUsage && u.pageUsage[reg.key] && u.pageUsage[reg.key].count > 0
      );

      const totalRegisteredVisits = usersUsingThisPage.reduce(
        (acc, u) => acc + (u.pageUsage[reg.key].count || 0),
        0
      );

      const aggregatedTotalViews = siteStats[reg.key]?.totalViews || totalRegisteredVisits;

      return {
        ...reg,
        uniqueUsersCount: usersUsingThisPage.length,
        totalVisits: Math.max(aggregatedTotalViews, totalRegisteredVisits),
        usersList: usersUsingThisPage,
      };
    });
  }, [users, siteStats]);

  // Overall metric totals
  const overallMetrics = useMemo(() => {
    const totalUsersWithEmail = users.filter((u) => u.email).length;
    const totalRecordedVisits = users.reduce((acc, u) => acc + u.totalVisits, 0);

    // Active in last 24 hours
    const oneDayAgo = fetchTimestamp ? fetchTimestamp - 24 * 60 * 60 * 1000 : 0;
    const activeToday = users.filter((u) => u.lastActiveAt && u.lastActiveAt >= oneDayAgo).length;

    // Find top page
    const sortedPages = [...pageBreakdown].sort((a, b) => b.uniqueUsersCount - a.uniqueUsersCount);
    const topPage = sortedPages[0] || { name: "Personalized For You", uniqueUsersCount: 0 };

    return {
      totalUsersWithEmail,
      totalRecordedVisits,
      activeToday,
      topPage,
    };
  }, [users, pageBreakdown, fetchTimestamp]);

  // Filtered and sorted users for the table
  const filteredUsers = useMemo(() => {
    let result = [...users];

    // 1. Filter by pageKey
    if (selectedPageKey !== "all") {
      result = result.filter(
        (u) => u.pageUsage && u.pageUsage[selectedPageKey] && u.pageUsage[selectedPageKey].count > 0
      );
    }

    // 2. Search query (email or displayName)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
      );
    }

    // 3. Sorting
    result.sort((a, b) => {
      if (sortBy === "lastActive") {
        return (b.lastActiveAt || 0) - (a.lastActiveAt || 0);
      }
      if (sortBy === "totalVisits") {
        if (selectedPageKey !== "all") {
          const aCount = a.pageUsage?.[selectedPageKey]?.count || 0;
          const bCount = b.pageUsage?.[selectedPageKey]?.count || 0;
          return bCount - aCount;
        }
        return b.totalVisits - a.totalVisits;
      }
      if (sortBy === "email") {
        return (a.email || "").localeCompare(b.email || "");
      }
      return 0;
    });

    return result;
  }, [users, selectedPageKey, searchQuery, sortBy]);

  // Export User Table to CSV
  const handleExportCsv = () => {
    const headers = [
      "User UID",
      "Email ID",
      "Display Name",
      "Total App Visits",
      "Last Active Page",
      "Last Active At",
      "Pages Used Summary",
    ];

    const rows = filteredUsers.map((u) => {
      const pagesSummary = Object.entries(u.pageUsage || {})
        .map(([k, p]) => `${p.name || k}: ${p.count}x`)
        .join(" | ");

      const lastDate = u.lastActiveAt ? new Date(u.lastActiveAt).toISOString() : "Never";

      return [
        `"${u.uid}"`,
        `"${u.email}"`,
        `"${u.displayName.replace(/"/g, '""')}"`,
        u.totalVisits,
        `"${u.lastActivePageName || u.lastActivePage}"`,
        `"${lastDate}"`,
        `"${pagesSummary.replace(/"/g, '""')}"`,
      ];
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `GetJobLink_User_Page_Usage_${selectedPageKey}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast?.("User page usage exported to CSV!", "success");
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Loading live user usage &amp; page navigation analytics...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Users className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                User Page Usage &amp; Feature Analytics
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track how many users use the <strong>For You Feed</strong>, <strong>Resume Builder</strong>, <strong>ATS Evaluator</strong>, and all tools with complete email identification.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Users */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Identified Users
            </span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {overallMetrics.totalUsersWithEmail.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Users signed in with Google / Email</p>
        </div>

        {/* Metric 2: Top Feature */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Most Popular Tool
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white truncate" title={overallMetrics.topPage.name}>
            {overallMetrics.topPage.name}
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
            {overallMetrics.topPage.uniqueUsersCount} unique users active
          </p>
        </div>

        {/* Metric 3: Total Recorded Visits */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Page Visits
            </span>
            <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
              <Eye className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {overallMetrics.totalRecordedVisits.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Aggregated across all registered pages</p>
        </div>

        {/* Metric 4: Active Users (24h) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Active Today (24h)
            </span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {overallMetrics.activeToday}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Users active within past 24 hours</p>
        </div>
      </div>

      {/* Feature & Page Breakdown Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Feature Usage Breakdown</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click on any card below to filter the user table to only see candidates using that specific tool.
            </p>
          </div>

          {selectedPageKey !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedPageKey("all")}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Show All Features &rarr;
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {pageBreakdown.map((p) => {
            const isSelected = selectedPageKey === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setSelectedPageKey(isSelected ? "all" : p.key)}
                className={`text-left p-3.5 rounded-2xl border transition-all text-xs ${
                  isSelected
                    ? "bg-blue-50/80 dark:bg-blue-950/60 border-blue-600 dark:border-blue-500 shadow-xs ring-2 ring-blue-500/20"
                    : "bg-slate-50/60 dark:bg-slate-850/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-1.5 text-blue-600 dark:text-blue-400">
                    {renderPageIcon(p.icon, "w-4 h-4")}
                    <span className="font-extrabold text-slate-900 dark:text-white truncate">
                      {p.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1">
                  <span className="text-slate-500 dark:text-slate-400 font-mono">
                    {p.path}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {p.uniqueUsersCount} users
                  </span>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
                  <span>{p.category}</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {p.totalVisits} visits
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filterable User Table with Email IDs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        {/* Controls Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>
                Registered Users &amp; Email Addresses ({filteredUsers.length})
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedPageKey === "all"
                ? "Showing all registered users and their page usage across GetJobLink."
                : `Showing users who visited ${PAGE_REGISTRY.find((p) => p.key === selectedPageKey)?.name || selectedPageKey}.`}
            </p>
          </div>

          {/* Search & Sort */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by email ID or name..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-56 sm:w-64 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Filter Dropdown */}
            <select
              value={selectedPageKey}
              onChange={(e) => setSelectedPageKey(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
            >
              <option value="all">All Pages / Tools</option>
              {PAGE_REGISTRY.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
            >
              <option value="lastActive">Sort: Recently Active</option>
              <option value="totalVisits">Sort: Most Visits</option>
              <option value="email">Sort: Email (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Quick Filter Pill Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setSelectedPageKey("all")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              selectedPageKey === "all"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            All Users ({users.length})
          </button>

          <button
            type="button"
            onClick={() => setSelectedPageKey("for-you")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              selectedPageKey === "for-you"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            For You Feed ({pageBreakdown.find((p) => p.key === "for-you")?.uniqueUsersCount || 0})
          </button>

          <button
            type="button"
            onClick={() => setSelectedPageKey("resume")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              selectedPageKey === "resume"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            Resume Builder ({pageBreakdown.find((p) => p.key === "resume")?.uniqueUsersCount || 0})
          </button>

          <button
            type="button"
            onClick={() => setSelectedPageKey("ats-checker")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              selectedPageKey === "ats-checker"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            ATS Checker ({pageBreakdown.find((p) => p.key === "ats-checker")?.uniqueUsersCount || 0})
          </button>

          <button
            type="button"
            onClick={() => setSelectedPageKey("passport")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              selectedPageKey === "passport"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            Passport ({pageBreakdown.find((p) => p.key === "passport")?.uniqueUsersCount || 0})
          </button>

          <button
            type="button"
            onClick={() => setSelectedPageKey("opportunity-map")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              selectedPageKey === "opportunity-map"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            Opportunity Map ({pageBreakdown.find((p) => p.key === "opportunity-map")?.uniqueUsersCount || 0})
          </button>
        </div>

        {/* User Records Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-850/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase font-bold text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">User Email &amp; Identity</th>
                <th className="py-3 px-4">Tools &amp; Pages Used</th>
                <th className="py-3 px-4 text-center">Visits</th>
                <th className="py-3 px-4">Last Active Page</th>
                <th className="py-3 px-4">Last Seen</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                    No users found matching current filter or search criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const usedPages = Object.values(user.pageUsage || {});
                  const isCurrentCopied = copiedEmail === user.email;

                  return (
                    <tr
                      key={user.uid}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-850/40 transition-colors"
                    >
                      {/* User Email & Identity */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2.5">
                          {user.photoURL ? (
                            <img
                              src={user.photoURL}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs shrink-0">
                              {(user.displayName || user.email || "U").charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="space-y-0.5 max-w-[220px]">
                            <div className="flex items-center space-x-1.5">
                              <span className="font-bold text-slate-900 dark:text-white truncate">
                                {user.displayName}
                              </span>
                            </div>

                            <div className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 text-[11px]">
                              <span className="font-mono truncate select-all">{user.email || "No email"}</span>
                              {user.email && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyEmail(user.email)}
                                  className="text-slate-400 hover:text-blue-600 p-0.5 transition-colors"
                                  title="Copy Email ID"
                                >
                                  {isCurrentCopied ? (
                                    <Check className="w-3 h-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Tools & Pages Used */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex flex-wrap gap-1">
                          {usedPages.length === 0 ? (
                            <span className="text-[11px] text-slate-400 italic">Exploring</span>
                          ) : (
                            usedPages.slice(0, 4).map((p, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setSelectedPageKey(p.key)}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                                  selectedPageKey === p.key
                                    ? "bg-blue-600 text-white border-blue-600"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400"
                                }`}
                              >
                                {p.name?.replace("Personalized ", "") || p.key} ({p.count || 1}x)
                              </button>
                            ))
                          )}
                          {usedPages.length > 4 && (
                            <span className="text-[10px] text-slate-400 self-center">
                              +{usedPages.length - 4} more
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Visits Count */}
                      <td className="py-3.5 px-4 text-center font-extrabold text-slate-900 dark:text-white">
                        {selectedPageKey !== "all"
                          ? user.pageUsage?.[selectedPageKey]?.count || 0
                          : user.totalVisits}
                      </td>

                      {/* Last Active Page */}
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-mono">
                          {user.lastActivePage || "/"}
                        </span>
                      </td>

                      {/* Last Seen */}
                      <td className="py-3.5 px-4 text-[11px] text-slate-500 dark:text-slate-400">
                        {user.lastActiveAt
                          ? new Date(user.lastActiveAt).toLocaleString("en-IN", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Recently"}
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedUserDetail(user)}
                          className="px-2.5 py-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Visit Audit Trail (Latest 20 Page Views) */}
      {recentLiveViews.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Real-Time Live Navigation Stream</span>
            </h3>
            <span className="text-[11px] font-semibold text-slate-400">
              Latest {recentLiveViews.length} events
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {recentLiveViews.map((view) => (
              <div
                key={view.id}
                className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50/50 dark:hover:bg-slate-850/30 px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center space-x-2.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      view.isRegistered ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {view.email || "Guest Visitor"}
                    </span>
                    <span className="text-slate-400 text-[11px] ml-1.5 font-mono">
                      visited {view.pageName || view.path}
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 font-mono">
                  {view.timestamp
                    ? new Date(view.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })
                    : ""}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User Details Modal */}
      {selectedUserDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                {selectedUserDetail.photoURL ? (
                  <img
                    src={selectedUserDetail.photoURL}
                    alt=""
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center font-bold text-sm">
                    {selectedUserDetail.displayName?.charAt(0) || "U"}
                  </div>
                )}
                <div>
                  <h4 className="text-base font-black text-slate-900 dark:text-white">
                    {selectedUserDetail.displayName}
                  </h4>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {selectedUserDetail.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1"
              >
                &times;
              </button>
            </div>

            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                All Pages Visited by this User
              </h5>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {Object.values(selectedUserDetail.pageUsage || {}).map((p, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200 block">
                        {p.name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">{p.path}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-extrabold text-blue-600 dark:text-blue-400 block">
                        {p.count} views
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {p.lastVisitedAt ? new Date(p.lastVisitedAt).toLocaleDateString() : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleCopyEmail(selectedUserDetail.email)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Email Address</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
