import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Swords,
  Flame,
  CheckCircle2,
  Circle,
  ChevronRight,
  Code2,
  FileText,
  Search,
  BookOpen,
  QrCode,
  ExternalLink,
  ShieldCheck,
  Award,
  Zap,
  Target,
  HelpCircle,
} from "lucide-react";
import SEO from "../components/SEO";
import { useToast } from "../context/ToastContext";

const MISSIONS_DATA = [
  // LEETCODE ALGORITHMIC MISSIONS
  {
    id: "lc-1",
    title: "Solve Two Sum (Hash Table & Array Indexing)",
    category: "LeetCode DSA",
    difficulty: "Easy",
    icon: Code2,
    xp: 35,
    description:
      "Master O(N) single-pass hash map lookups. Standard technical screening round opener across Google, Meta, and Uber.",
    link: "https://leetcode.com/problems/two-sum/",
    actionText: "Solve on LeetCode",
    isExternal: true,
  },
  {
    id: "lc-2",
    title: "Solve Valid Parentheses (Monotonic Stack & Parsing)",
    category: "LeetCode DSA",
    difficulty: "Easy",
    icon: Code2,
    xp: 40,
    description:
      "Evaluate nested bracket grammars with LIFO stack order. Classic compiler & syntax token verification test.",
    link: "https://leetcode.com/problems/valid-parentheses/",
    actionText: "Solve on LeetCode",
    isExternal: true,
  },
  {
    id: "lc-3",
    title: "Implement LRU Cache (Doubly Linked List + Hash Map)",
    category: "LeetCode DSA",
    difficulty: "Medium",
    icon: Code2,
    xp: 75,
    description:
      "Design an in-memory cache eviction policy operating in O(1) time complexity. Most asked question at Amazon, Microsoft & Uber.",
    link: "https://leetcode.com/problems/lru-cache/",
    actionText: "Solve on LeetCode",
    isExternal: true,
  },
  {
    id: "lc-4",
    title: "Traverse Number of Islands (BFS / DFS Matrix Exploration)",
    category: "LeetCode DSA",
    difficulty: "Medium",
    icon: Code2,
    xp: 70,
    description:
      "Count connected components on 2D grids using boundary checks and visited matrix sets. Essential graph traversal pattern.",
    link: "https://leetcode.com/problems/number-of-islands/",
    actionText: "Solve on LeetCode",
    isExternal: true,
  },
  {
    id: "lc-5",
    title: "Topological Sort on Course Schedule (Directed Graph Cycles)",
    category: "LeetCode DSA",
    difficulty: "Medium",
    icon: Code2,
    xp: 80,
    description:
      "Detect deadlocks and dependency cycles using Kahn's in-degree queue or DFS coloring. Foundational for package dependency managers.",
    link: "https://leetcode.com/problems/course-schedule/",
    actionText: "Solve on LeetCode",
    isExternal: true,
  },
  {
    id: "lc-6",
    title: "Partition Median of Two Sorted Arrays (Logarithmic Binary Search)",
    category: "LeetCode DSA",
    difficulty: "Hard",
    icon: Code2,
    xp: 120,
    description:
      "Find the median element in O(log(min(m, n))) by partitioning arrays. Advanced divide-and-conquer logic asked in senior tech rounds.",
    link: "https://leetcode.com/problems/median-of-two-sorted-arrays/",
    actionText: "Solve on LeetCode",
    isExternal: true,
  },

  // CAREER READINESS & PROOF MISSIONS
  {
    id: "m-1",
    title: "Evaluate Your Resume against ATS Standards",
    category: "Resume & ATS",
    difficulty: "Core",
    icon: FileText,
    xp: 50,
    description:
      "Upload your resume into ATS Checker and audit your keyword density, formatting score, and parseability for Greenhouse and Lever.",
    link: "/ats-checker",
    actionText: "Open ATS Checker",
  },
  {
    id: "m-passport",
    title: "Generate Your Verified Job Seeker Passport & QR Code",
    category: "Passport & Identity",
    difficulty: "Core",
    icon: QrCode,
    xp: 45,
    description:
      "Create your privacy-first, zero-spam technical profile with instant QR code generation to share directly with hiring leads.",
    link: "/passport",
    actionText: "View Passport",
  },
  {
    id: "m-community",
    title: "Share an OA or Interview Insight in the Community Lounge",
    category: "Community",
    difficulty: "Core",
    icon: Swords,
    xp: 40,
    description:
      "Help fellow engineers by contributing real test round patterns, compensation data, or interview tips in the discussions.",
    link: "/community",
    actionText: "Visit Lounge",
  },
  {
    id: "m-3",
    title: "Explore the Opportunity Map cluster",
    category: "Discovery",
    difficulty: "Core",
    icon: Search,
    xp: 40,
    description:
      "Discover tech domain opportunities matching your target stack and analyze market velocity on the interactive map.",
    link: "/opportunity-map",
    actionText: "Explore Map",
  },
  {
    id: "m-4",
    title: "Submit a Technical Project Proof",
    category: "Proof & Systems",
    difficulty: "Advanced",
    icon: ShieldCheck,
    xp: 60,
    description:
      "Link your GitHub repository to generate proof metrics validating your hands-on code quality, commit history, and test coverage.",
    link: "/project-proof",
    actionText: "Go to Project Proof",
  },
  {
    id: "m-5",
    title: "Study a Real-Time Distributed Systems Career Guide",
    category: "Learning",
    difficulty: "Core",
    icon: BookOpen,
    xp: 45,
    description:
      "Learn how senior staff engineers architect idempotency, rate limiting, and event streaming for millions of concurrent users.",
    link: "/career-guides",
    actionText: "Read Career Guides",
  },
];

export default function MissionsPage() {
  const { showToast } = useToast();
  const [activeFilter, setActiveFilter] = useState("all");

  const [completedIds, setCompletedIds] = useState(() => {
    try {
      const stored = localStorage.getItem("gjl_completed_missions");
      return stored ? new Set(JSON.parse(stored)) : new Set(["m-1", "lc-1"]);
    } catch {
      return new Set(["m-1", "lc-1"]);
    }
  });

  const totalXP = useMemo(() => {
    return Array.from(completedIds).reduce((acc, id) => {
      const m = MISSIONS_DATA.find((item) => item.id === id);
      return acc + (m ? m.xp : 0);
    }, 0);
  }, [completedIds]);

  // Determine candidate rank tier based on cumulative XP
  const rankTier = useMemo(() => {
    if (totalXP >= 400) return { name: "Staff Contributor", badge: "Level 4", color: "purple" };
    if (totalXP >= 250) return { name: "Senior Practitioner", badge: "Level 3", color: "blue" };
    if (totalXP >= 120) return { name: "Tech Practitioner", badge: "Level 2", color: "emerald" };
    return { name: "Apprentice Engineer", badge: "Level 1", color: "amber" };
  }, [totalXP]);

  const filteredMissions = useMemo(() => {
    if (activeFilter === "all") return MISSIONS_DATA;
    if (activeFilter === "leetcode") return MISSIONS_DATA.filter((m) => m.category === "LeetCode DSA");
    if (activeFilter === "ats") return MISSIONS_DATA.filter((m) => m.category === "Resume & ATS" || m.category === "Passport & Identity");
    if (activeFilter === "proof") return MISSIONS_DATA.filter((m) => m.category === "Proof & Systems" || m.category === "Learning" || m.category === "Discovery" || m.category === "Community");
    return MISSIONS_DATA;
  }, [activeFilter]);

  const toggleMission = (id) => {
    setCompletedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        showToast("Mission reset", "info");
      } else {
        next.add(id);
        const m = MISSIONS_DATA.find((item) => item.id === id);
        showToast(`🎉 Mission Completed! +${m?.xp || 50} XP added to your Career Identity!`, "success");
      }
      try {
        localStorage.setItem("gjl_completed_missions", JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <SEO
        title="Career Missions & Gamified Engineering Milestones | GetJobLink"
        description="Level up your career with curated LeetCode algorithmic challenges, ATS resume audits, project proof, and verifiable Career XP points."
        canonicalUrl="https://getjoblink.in/missions"
        noIndex={true}
      />

      {/* Header Banner */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-10 transition-colors">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mb-4 font-medium">
            <Link to="/" className="hover:text-blue-600 dark:hover:text-blue-400">
              Home
            </Link>
            <ChevronRight className="w-3 h-3" />
            <span>Career Tools</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-slate-900 dark:text-white font-semibold">Career Missions</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                <Swords className="w-3.5 h-3.5 text-amber-500" />
                <span>Gamified Skill Advancement</span>
              </div>
              <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Career <span className="text-blue-600 dark:text-blue-400">Missions</span>
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Consistency compounds. Solve curated LeetCode problems, audit your resume against ATS
                parsers, and earn verifiable Career XP points that boost your hiring rank.
              </p>
            </div>

            {/* Streak & XP Widget */}
            <div className="bg-slate-900 text-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-800 dark:border-slate-700 shadow-xl flex items-center space-x-6 shrink-0">
              <div className="text-center">
                <div className="flex items-center justify-center space-x-1 text-amber-400 mb-0.5">
                  <Flame className="w-4 h-4 fill-amber-400" />
                  <span className="text-2xl font-black font-mono">4</span>
                </div>
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  Day Streak
                </div>
              </div>
              <div className="h-8 w-px bg-slate-700" />
              <div className="text-center">
                <div className="text-2xl font-black font-mono text-emerald-400 mb-0.5">
                  {totalXP}
                </div>
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  Career XP
                </div>
              </div>
              <div className="h-8 w-px bg-slate-700" />
              <div className="text-center">
                <span className="text-[11px] font-black px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  {rankTier.badge}
                </span>
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">
                  {rankTier.name.split(" ")[0]}
                </div>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: "all", label: "All Missions", count: MISSIONS_DATA.length },
              { id: "leetcode", label: "LeetCode & Algorithms", count: MISSIONS_DATA.filter((m) => m.category === "LeetCode DSA").length },
              { id: "ats", label: "Resume & Passport", count: MISSIONS_DATA.filter((m) => m.category === "Resume & ATS" || m.category === "Passport & Identity").length },
              { id: "proof", label: "Systems & Proof", count: MISSIONS_DATA.filter((m) => m.category === "Proof & Systems" || m.category === "Learning" || m.category === "Discovery" || m.category === "Community").length },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  activeFilter === f.id
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {f.label} ({f.count})
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Missions List */}
        <div className="space-y-3.5">
          {filteredMissions.map((m) => {
            const isDone = completedIds.has(m.id);
            return (
              <div
                key={m.id}
                className={`p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDone
                    ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs"
                }`}
              >
                <div className="flex items-start space-x-3.5 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleMission(m.id)}
                    className="mt-0.5 shrink-0 focus:outline-none"
                    title={isDone ? "Mark as incomplete" : "Mark as completed"}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 hover:text-slate-400" />
                    )}
                  </button>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                        {m.category}
                      </span>
                      {m.difficulty && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            m.difficulty === "Easy"
                              ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400"
                              : m.difficulty === "Medium"
                              ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400"
                              : m.difficulty === "Hard"
                              ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400"
                              : "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400"
                          }`}
                        >
                          {m.difficulty}
                        </span>
                      )}
                      <span className="text-[11px] font-extrabold text-blue-600 dark:text-blue-400">
                        +{m.xp} XP
                      </span>
                    </div>
                    <h3
                      className={`text-sm font-bold ${
                        isDone
                          ? "line-through text-slate-500 dark:text-slate-400"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {m.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {m.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                  {m.isExternal ? (
                    <a
                      href={m.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shadow-2xs"
                    >
                      <span>{m.actionText}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  ) : (
                    <Link
                      to={m.link}
                      className="inline-flex items-center space-x-1 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors shadow-2xs"
                    >
                      <span>{m.actionText}</span>
                      <ChevronRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* EDUCATIONAL GUIDE: WHAT IS CAREER XP AND HOW IS IT USED? */}
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 text-blue-600 dark:text-blue-400">
            <HelpCircle className="w-5 h-5" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              What is Career XP & How is it Used?
            </h2>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Career XP represents your verifiable technical proof of work. Unlike unverified claim
            keywords on a PDF, XP points quantify hands-on consistency, algorithmic problem solving,
            and preparation readiness.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Award className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                1. Verified Passport Rank
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                XP establishes your Career Readiness Tier (Apprentice → Practitioner → Senior →
                Staff). This badge displays on your Job Seeker Passport QR code scanned by recruiters.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Zap className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                2. Job Match Intelligence Boost
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Higher XP validates your skill mastery, increasing your algorithmic match percentage
                in your For-You Feed and highlighting you to hiring teams actively looking for vetted candidates.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2">
              <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950 flex items-center justify-center text-purple-600 dark:text-purple-400">
                <Target className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                3. Recruiter Talent Radar Priority
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Candidates with 250+ verified XP are surfaced in high-velocity hiring signals and
                receive priority direct referral links from alumni and engineering peers.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
