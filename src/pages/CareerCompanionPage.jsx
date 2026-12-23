import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Compass,
  Sparkles,
  FileText,
  Bookmark,
  Briefcase,
  Target,
  MessageSquare,
  ExternalLink,
  CheckCircle2,
  LogIn,
  ArrowRight,
  Plus,
  Loader2,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import SEO from "../components/SEO";
import JobFitReportCard from "../components/CareerCompanion/JobFitReportCard";
import SkillGapRoadmapSection from "../components/CareerCompanion/SkillGapRoadmapSection";
import InterviewPrepSection from "../components/CareerCompanion/InterviewPrepSection";
import ApplicationTrackerSection from "../components/CareerCompanion/ApplicationTrackerSection";
import ApplicationJourney3D from "../components/three/ApplicationJourney3D";
import {
  buildCompanionRecommendations,
  buildSkillGapRoadmap,
  computeResumeCompletion,
  summarizeTrackerByStage,
} from "../utils/careerCompanionEngine";
import {
  addJobToApplicationTracker,
  deleteApplicationTrackerEntry,
  loadCandidateCompanionData,
  saveJobFitAnalysisRecord,
  saveSkillRoadmapStatus,
  updateApplicationTrackerEntry,
} from "../services/careerCompanionService";
import {
  fetchStaticJobsSnapshot,
  getCachedActiveJobsSync,
} from "../utils/sharedJobsService";
import { getApplyUrl, isRemoteJob } from "../utils/jobClassification";
import { isJobExpired } from "../utils/seoHelpers";
import {
  trackApplicationTrackerUpdated,
  trackApplyClick,
  trackCareerCompanionView,
  trackInterviewPrepOpened,
  trackJobAddedToTracker,
  trackRoadmapViewed,
  trackSkillProgressUpdated,
} from "../utils/gaAnalytics";

const TABS = [
  { id: "overview", label: "Overview", icon: Compass },
  { id: "jobfit", label: "JobFit Check", icon: Sparkles },
  { id: "roadmap", label: "Skill Roadmap", icon: Target },
  { id: "interview", label: "Interview Prep", icon: MessageSquare },
  { id: "tracker", label: "Application Tracker", icon: Briefcase },
];

export default function CareerCompanionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser, userProfile, loadingAuth, loginWithGoogle, saveUserResume } = useAuth();
  const { showToast } = useToast();

  const initialTab = searchParams.get("tab") || "overview";
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : "overview"
  );

  const [loadingData, setLoadingData] = useState(false);
  const [activeJobs, setActiveJobs] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [jobFitAnalyses, setJobFitAnalyses] = useState([]);
  const [roadmapProgress, setRoadmapProgress] = useState({});
  const [trackerEntries, setTrackerEntries] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [updatingSkillId, setUpdatingSkillId] = useState(null);

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab && TABS.some((t) => t.id === paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (loadingAuth) return;
    trackCareerCompanionView(activeTab, Boolean(currentUser));
  }, [activeTab, currentUser, loadingAuth]);

  // Load candidate private data + active jobs once cleanly
  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      if (!currentUser) return;
      setLoadingData(true);
      try {
        const cachedJobs = getCachedActiveJobsSync();
        const jobsLoader =
          cachedJobs && cachedJobs.length > 0
            ? Promise.resolve(cachedJobs)
            : fetchStaticJobsSnapshot().then(async (snapJobs) => {
                if (snapJobs && snapJobs.length > 0) return snapJobs;
                const qSnap = await getDocs(
                  query(collection(db, "jobs"), orderBy("createdAt", "desc"), limit(100))
                );
                return qSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
              });

        const [candidateData, rawJobs] = await Promise.all([
          loadCandidateCompanionData(currentUser.uid),
          jobsLoader,
        ]);

        if (!mounted) return;
        const cleanJobs = (rawJobs || []).filter(
          (j) =>
            j &&
            j.id &&
            !isJobExpired(j) &&
            !["pending_approval", "rejected", "closed", "expired", "draft"].includes(
              String(j.status || "active").toLowerCase()
            )
        );
        setActiveJobs(cleanJobs);
        setSavedJobs(candidateData.savedJobs);
        setJobFitAnalyses(candidateData.jobFitAnalyses);
        setRoadmapProgress(candidateData.roadmapProgress);
        setTrackerEntries(candidateData.trackerEntries);

        const requestedJobId = searchParams.get("jobId");
        const candidatePool = [...cleanJobs, ...candidateData.savedJobs];
        const preselected =
          (requestedJobId && candidatePool.find((j) => j.id === requestedJobId)) ||
          candidateData.savedJobs[0] ||
          cleanJobs[0] ||
          null;
        setSelectedJob((prev) => prev || preselected);
      } catch (err) {
        console.warn("Career Companion hydration notice:", err?.message);
      } finally {
        if (mounted) setLoadingData(false);
      }
    }
    hydrate();
    return () => {
      mounted = false;
    };
  }, [currentUser, searchParams]);

  const completion = useMemo(() => computeResumeCompletion(userProfile || {}), [userProfile]);

  const recommendations = useMemo(
    () =>
      buildCompanionRecommendations({
        jobs: activeJobs,
        userProfile,
        savedJobs,
        jobFitAnalyses,
        limit: 6,
      }),
    [activeJobs, userProfile, savedJobs, jobFitAnalyses]
  );

  const aggregatedMissingSkills = useMemo(() => {
    const collected = [];
    jobFitAnalyses.slice(0, 5).forEach((a) => {
      (a.missingSkills || []).forEach((s) => collected.push(s));
    });
    if (collected.length === 0) {
      recommendations.slice(0, 3).forEach((r) => {
        (r.missingRequirements || []).forEach((s) => collected.push(s));
      });
    }
    return collected;
  }, [jobFitAnalyses, recommendations]);

  const primaryRoleCategory = jobFitAnalyses[0]?.roleCategory || "general";

  const roadmapItems = useMemo(
    () =>
      buildSkillGapRoadmap({
        missingSkills: aggregatedMissingSkills,
        roleCategory: primaryRoleCategory,
        progressMap: roadmapProgress,
      }),
    [aggregatedMissingSkills, primaryRoleCategory, roadmapProgress]
  );

  const selectTab = (tabId, jobOverride = null) => {
    setActiveTab(tabId);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", tabId);
    if (jobOverride?.id) {
      setSelectedJob(jobOverride);
      nextParams.set("jobId", jobOverride.id);
    }
    setSearchParams(nextParams, { replace: true });

    if (tabId === "roadmap") {
      trackRoadmapViewed(roadmapItems.length);
    } else if (tabId === "interview") {
      trackInterviewPrepOpened(jobOverride || selectedJob);
    }
  };

  const trackerSummary = useMemo(() => summarizeTrackerByStage(trackerEntries), [trackerEntries]);

  const prepAvailableJobs = useMemo(() => {
    const seen = new Set();
    const list = [];
    [selectedJob, ...savedJobs, ...activeJobs.slice(0, 20)].forEach((j) => {
      if (j && j.id && !seen.has(j.id)) {
        seen.add(j.id);
        list.push(j);
      }
    });
    return list;
  }, [selectedJob, savedJobs, activeJobs]);

  const handleSaveAnalysis = async (analysis) => {
    if (!currentUser) return;
    const saved = await saveJobFitAnalysisRecord(currentUser.uid, analysis);
    setJobFitAnalyses((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
    showToast("JobFit analysis saved to your Career Companion!");
  };

  const handleUpdateSkillStatus = async (skillItem, nextStatus) => {
    if (!currentUser) return;
    setUpdatingSkillId(skillItem.id);
    try {
      const updated = await saveSkillRoadmapStatus(currentUser.uid, skillItem, nextStatus);
      setRoadmapProgress((prev) => ({ ...prev, [skillItem.id]: updated }));
      trackSkillProgressUpdated(skillItem.skill, nextStatus);
      showToast(`${skillItem.skill} marked as ${nextStatus.replace("_", " ")}`);
    } catch (err) {
      showToast(err?.message || "Could not update skill progress.", "error");
    } finally {
      setUpdatingSkillId(null);
    }
  };

  const handleAddJobToTracker = async (job, defaultStatus = "Saved") => {
    if (!currentUser) {
      showToast("Sign in to save jobs to your Application Tracker.", "info");
      return;
    }
    try {
      const res = await addJobToApplicationTracker(
        currentUser.uid,
        { job, status: defaultStatus },
        trackerEntries
      );
      if (res.duplicate) {
        showToast(`${job.title} at ${job.company} is already in your Application Tracker.`, "info");
        return;
      }
      setTrackerEntries((prev) => [res.record, ...prev]);
      trackJobAddedToTracker(job, defaultStatus);
      showToast(`Added "${job.title}" to your Application Tracker!`);
    } catch (err) {
      showToast(err?.message || "Could not add job to tracker.", "error");
    }
  };

  const handleAddCustomTracker = async (input) => {
    if (!currentUser) return;
    const res = await addJobToApplicationTracker(currentUser.uid, input, trackerEntries);
    if (res.duplicate) {
      showToast("This role is already in your Application Tracker.", "info");
      return;
    }
    setTrackerEntries((prev) => [res.record, ...prev]);
    trackJobAddedToTracker(
      { id: res.record.id, title: res.record.jobTitle, company: res.record.companyName },
      res.record.status
    );
    showToast("Application added to your tracker!");
  };

  const handleUpdateTracker = async (entryId, patch) => {
    if (!currentUser) return;
    try {
      const updated = await updateApplicationTrackerEntry(currentUser.uid, entryId, patch);
      setTrackerEntries((prev) =>
        prev.map((e) => (e.id === entryId ? { ...e, ...updated } : e))
      );
      trackApplicationTrackerUpdated(patch.status || "updated", patch.status ? "status_change" : "edit");
      showToast("Application updated.");
    } catch (err) {
      showToast(err?.message || "Could not update application.", "error");
    }
  };

  const handleDeleteTracker = async (entryId) => {
    if (!currentUser) return;
    try {
      await deleteApplicationTrackerEntry(currentUser.uid, entryId);
      setTrackerEntries((prev) => prev.filter((e) => e.id !== entryId));
      trackApplicationTrackerUpdated("deleted", "delete");
      showToast("Application removed from tracker.");
    } catch (err) {
      showToast(err?.message || "Could not delete entry.", "error");
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await loginWithGoogle();
      showToast("Signed in! Welcome to Career Companion.");
    } catch (err) {
      if (err.code !== "auth/popup-closed-by-user") {
        showToast(err?.message || "Sign in failed.", "error");
      }
    }
  };

  // Logged-Out Public Landing Page (Indexable, Original Value, Zero Ads)
  if (!loadingAuth && !currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors">
        <SEO
          title="GetJobLink Career Companion — JobFit, Skill Roadmap & Application Tracker"
          description="Find your fit, improve missing technical skills with free verified resources, practice JD-based interview prep, and track applications cleanly in one workspace."
          canonicalUrl="/career-companion"
          noIndex={false}
        />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
          {/* Hero */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-10 shadow-xs space-y-5">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5" />
              <span>GetJobLink Career Companion</span>
            </div>

            <div className="space-y-3 max-w-2xl">
              <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                Find your fit. Improve your skills.{" "}
                <span className="text-blue-600 dark:text-blue-400">Get interview-ready.</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Move beyond browsing job boards. GetJobLink Career Companion brings resume-to-JD suitability checks, honest skill gap learning paths, tailored interview checklists, and private application tracking into one candidate workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="inline-flex items-center space-x-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-2xl shadow-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In to Open Your Workspace</span>
              </button>
              <Link
                to="/resume"
                className="inline-flex items-center space-x-2 px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-bold rounded-2xl transition-colors"
              >
                <FileText className="w-4 h-4" />
                <span>Build ATS Resume</span>
              </Link>
              <Link
                to="/jobs/india"
                className="inline-flex items-center space-x-1.5 px-4 py-3 text-blue-600 dark:text-blue-400 text-sm font-bold hover:underline"
              >
                <span>Browse Verified Jobs</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>

          {/* 3D Application Journey Pipeline */}
          <ApplicationJourney3D
            summary={{}}
            onSelectStage={() => loginWithGoogle?.()}
          />

          {/* 4 Core Pillars */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            {[
              {
                icon: Sparkles,
                title: "1. JobFit — Transparent Resume vs JD Matching",
                body: "Compare your saved resume against any job description on skills overlap, experience years, education cues, and role alignment. Understand every calculation clearly without fake hiring promises.",
              },
              {
                icon: Target,
                title: "2. Skill Gap Roadmap with Verified Free Resources",
                body: "Turn missing skills into an ordered Beginner → Intermediate → Advanced self-study sequence backed by official documentation and practical mini-projects.",
              },
              {
                icon: MessageSquare,
                title: "3. JD-Grounded Interview Preparation Kit",
                body: "Practice technical concepts, JavaScript/React/Node topics where relevant, DSA patterns, system design pillars, and STAR behavioral prompts tailored to the listing.",
              },
              {
                icon: Briefcase,
                title: "4. Private Candidate Application Tracker",
                body: "Organize applications cleanly across Saved, Applied, Assessment, Interview, Offer, and Rejected stages with personal notes and follow-up reminders.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-2.5"
                >
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    {card.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {card.body}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Helpful Internal Resources */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Your saved resumes, JobFit reports, and application notes stay private to your signed-in account.</span>
            </div>
            <div className="flex flex-wrap gap-3 font-bold">
              <Link to="/ats-checker" className="text-blue-600 dark:text-blue-400 hover:underline">
                Free ATS Checker →
              </Link>
              <Link to="/career-guides" className="text-blue-600 dark:text-blue-400 hover:underline">
                Career Roadmaps →
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors pb-14">
      <SEO
        title="Career Companion Dashboard | GetJobLink"
        description="Private candidate workspace for JobFit analysis, skill gap learning roadmaps, interview preparation, and application tracking."
        canonicalUrl="/career-companion"
        noIndex={true}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {/* Top Welcome & Tagline Header */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                <Compass className="w-3.5 h-3.5" />
                <span>GetJobLink Career Companion</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Welcome back, {currentUser?.displayName?.split(" ")[0] || "Candidate"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                Find your fit. Improve your skills. Get interview-ready.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                to="/resume"
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Resume Builder</span>
              </Link>
              <Link
                to="/ats-checker"
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>ATS Checker</span>
              </Link>
              <Link
                to="/jobs/india"
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                <span>Browse Jobs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Workspace Sub-Navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800 scrollbar-none">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectTab(tab.id)}
                  className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                    active
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === "tracker" && trackerEntries.length > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        active ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    >
                      {trackerEntries.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {loadingData ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 flex items-center justify-center space-x-2 text-xs font-semibold text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>Loading your Career Companion workspace...</span>
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Profile &amp; Resume
                    </span>
                    <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
                      {completion.percentage}% Ready
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                      {completion.completedCount} of {completion.totalSteps} items configured
                    </span>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      JobFit Analyses
                    </span>
                    <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                      {jobFitAnalyses.length}
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab("jobfit")}
                      className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline mt-1"
                    >
                      Run new JobFit check →
                    </button>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Tracked Applications
                    </span>
                    <div className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
                      {trackerEntries.length}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                      {trackerSummary.Applied || 0} Applied &bull; {trackerSummary.Interview || 0} Interview
                    </span>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Saved Jobs
                    </span>
                    <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                      {savedJobs.length}
                    </div>
                    <Link
                      to="/profile/saved-jobs"
                      className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline mt-1 inline-block"
                    >
                      Manage saved jobs →
                    </Link>
                  </div>
                </div>

                {/* Resume Readiness & Skill Roadmap Shortcuts */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-black text-sm text-slate-900 dark:text-white">
                        Resume &amp; Profile Completion
                      </h2>
                      <span className="font-black text-blue-600 dark:text-blue-400">
                        {completion.percentage}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all"
                        style={{ width: `${completion.percentage}%` }}
                      />
                    </div>
                    <ul className="space-y-2">
                      {completion.steps.map((st) => (
                        <li key={st.key} className="flex items-center space-x-2">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              st.done ? "text-emerald-500" : "text-slate-300 dark:text-slate-600"
                            }`}
                          />
                          <span
                            className={
                              st.done
                                ? "text-slate-800 dark:text-slate-200 font-semibold"
                                : "text-slate-400"
                            }
                          >
                            {st.label}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {!completion.hasResumeText && (
                      <Link
                        to="/profile"
                        className="block text-center px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                      >
                        Upload Saved Resume in Profile
                      </Link>
                    )}
                  </div>

                  {/* Skill Suggestions & Interview Shortcuts */}
                  <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-black text-sm text-slate-900 dark:text-white">
                          Skill Improvement &amp; Interview Readiness
                        </h2>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Top skills appearing in your missing keywords and active job matches.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectTab("roadmap")}
                        className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
                      >
                        Full Roadmap →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {roadmapItems.slice(0, 4).map((item) => (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 dark:text-white block truncate">
                              {item.skill}
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">
                              {item.level} &bull; {item.status.replace("_", " ")}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => selectTab("roadmap")}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-blue-600 dark:text-blue-400 shrink-0"
                          >
                            Learn
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Need interview practice for an upcoming round?
                      </span>
                      <button
                        type="button"
                        onClick={() => selectTab("interview", selectedJob || activeJobs[0])}
                        className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Open Interview Prep Kit</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Personalized Job Recommendations */}
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Personalized Active Matches</span>
                      </span>
                      <h2 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                        Recommended Jobs for You
                      </h2>
                    </div>
                    <Link
                      to="/for-you"
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Open Full Match Feed →
                    </Link>
                  </div>

                  {recommendations.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      No active recommendations loaded right now. Visit{" "}
                      <Link to="/jobs/india" className="text-blue-600 underline font-bold">
                        Jobs Board
                      </Link>{" "}
                      to browse all verified opportunities.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {recommendations.map(({ job, score, whyRecommended, matchingSkills, missingRequirements }) => {
                        const applyUrl = getApplyUrl(job);
                        return (
                          <div
                            key={job.id}
                            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <Link
                                    to={`/job/${job.id}`}
                                    className="font-black text-sm text-slate-900 dark:text-white hover:text-blue-600 block truncate"
                                  >
                                    {job.title}
                                  </Link>
                                  <span className="text-slate-600 dark:text-slate-300 font-semibold">
                                    {job.company} &bull; {job.location || (isRemoteJob(job) ? "Remote" : "India")}
                                  </span>
                                </div>
                                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-black">
                                  {score}% Fit
                                </span>
                              </div>

                              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                                <strong>Why recommended:</strong> {whyRecommended}
                              </p>

                              {matchingSkills.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {matchingSkills.slice(0, 4).map((s) => (
                                    <span
                                      key={s}
                                      className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {missingRequirements.length > 0 && (
                                <div className="text-[11px] text-amber-700 dark:text-amber-300">
                                  <strong>To highlight / review:</strong>{" "}
                                  {missingRequirements.slice(0, 3).join(", ")}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700">
                              <button
                                type="button"
                                onClick={() => selectTab("jobfit", job)}
                                className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                              >
                                Check My Fit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddJobToTracker(job, "Saved")}
                                className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add to Tracker</span>
                              </button>
                              {applyUrl && (
                                <a
                                  href={applyUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    trackApplyClick(job, {
                                      source: "career_companion",
                                      pageType: "career_companion",
                                      applicationUrl: applyUrl,
                                    })
                                  }
                                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-blue-600 dark:text-blue-400 font-bold hover:underline ml-auto"
                                >
                                  <span>Apply</span>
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

                {/* Recent JobFit Analyses & Saved Jobs */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-3">
                    <h3 className="font-black text-sm text-slate-900 dark:text-white">
                      Recent JobFit Analyses ({jobFitAnalyses.length})
                    </h3>
                    {jobFitAnalyses.length === 0 ? (
                      <p className="text-slate-400 py-4">
                        No saved JobFit reports yet. Click <strong>Check My Fit</strong> on any job detail page or recommended card above.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {jobFitAnalyses.slice(0, 8).map((item) => (
                          <div
                            key={item.id}
                            className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-slate-900 dark:text-white block truncate">
                                {item.jobTitle} — {item.company}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                Match: {item.overallMatch}% &bull; Missing: {(item.missingSkills || []).slice(0, 3).join(", ") || "None"}
                              </span>
                            </div>
                            <Link
                              to={`/job/${item.jobId}`}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-blue-600 dark:text-blue-400 shrink-0"
                            >
                              View Job
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-1.5">
                        <Bookmark className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span>Saved Jobs ({savedJobs.length})</span>
                      </h3>
                      <Link
                        to="/profile/saved-jobs"
                        className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
                      >
                        See All →
                      </Link>
                    </div>
                    {savedJobs.length === 0 ? (
                      <p className="text-slate-400 py-4">
                        Bookmark interesting jobs to run JobFit checks and interview prep from one place.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {savedJobs.slice(0, 8).map((sj) => (
                          <div
                            key={sj.id}
                            className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/job/${sj.jobId || sj.id}`}
                                className="font-bold text-slate-900 dark:text-white hover:text-blue-600 block truncate"
                              >
                                {sj.title}
                              </Link>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {sj.company} &bull; {sj.location || "India"}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddJobToTracker({ ...sj, id: sj.jobId || sj.id }, "Saved")}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200 shrink-0"
                            >
                              Track
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* JOBFIT TAB */}
            {activeTab === "jobfit" && (
              <div className="space-y-4">
                {prepAvailableJobs.length > 0 && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      Select a Job Posting to Compare Against Your Resume:
                    </span>
                    <select
                      aria-label="Select Job Posting for JobFit"
                      value={selectedJob?.id || ""}
                      onChange={(e) => {
                        const found = prepAvailableJobs.find((j) => j.id === e.target.value);
                        if (found) setSelectedJob(found);
                      }}
                      className="sm:w-96 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white"
                    >
                      {prepAvailableJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title} — {j.company}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <JobFitReportCard
                  job={selectedJob}
                  currentUser={currentUser}
                  userProfile={userProfile}
                  onLogin={handleGoogleLogin}
                  onSaveResume={saveUserResume}
                  onSaveAnalysis={handleSaveAnalysis}
                  onOpenRoadmap={() => selectTab("roadmap")}
                  onOpenInterviewPrep={(j) => selectTab("interview", j)}
                  onAddToTracker={(j) => handleAddJobToTracker(j, "Saved")}
                  initialAnalysis={
                    jobFitAnalyses.find((a) => a.jobId === selectedJob?.id) || null
                  }
                  source="career_companion"
                />
              </div>
            )}

            {/* SKILL ROADMAP TAB */}
            {activeTab === "roadmap" && (
              <SkillGapRoadmapSection
                roadmapItems={roadmapItems}
                onUpdateStatus={handleUpdateSkillStatus}
                updatingSkillId={updatingSkillId}
              />
            )}

            {/* INTERVIEW PREP TAB */}
            {activeTab === "interview" && (
              <InterviewPrepSection
                selectedJob={selectedJob}
                availableJobs={prepAvailableJobs}
                onSelectJob={(j) => {
                  setSelectedJob(j);
                  trackInterviewPrepOpened(j);
                }}
              />
            )}

            {/* APPLICATION TRACKER TAB */}
            {activeTab === "tracker" && (
              <div className="space-y-5">
                <ApplicationJourney3D summary={trackerSummary} />
                <ApplicationTrackerSection
                  entries={trackerEntries}
                  onAddCustom={handleAddCustomTracker}
                  onUpdateEntry={handleUpdateTracker}
                  onDeleteEntry={handleDeleteTracker}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
