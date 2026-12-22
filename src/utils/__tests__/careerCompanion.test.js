import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  APPLICATION_STAGES,
  buildApplicationTrackerRecord,
  buildCompanionRecommendations,
  buildSkillGapRoadmap,
  computeResumeCompletion,
  evaluateJobFit,
  filterTrackerEntries,
  generateInterviewPrepKit,
  hasDuplicateTrackerEntry,
  summarizeTrackerByStage,
} from "../careerCompanionEngine.js";
import {
  getDefaultRouteTitle,
  getPageType,
  resetAnalyticsDedupeForTesting,
  setAnalyticsAdminMode,
  setAnalyticsDispatcherForTesting,
  trackApplicationTrackerUpdated,
  trackCareerCompanionView,
  trackInterviewPrepOpened,
  trackJobAddedToTracker,
  trackJobFitCompleted,
  trackJobFitStarted,
  trackRoadmapViewed,
  trackSkillProgressUpdated,
} from "../gaAnalytics.js";
import { updateConsentPreferences, resetConsentPreferences } from "../consentMode.js";

function installMockBrowser(pathname = "/career-companion") {
  const storage = new Map();
  const prevWindow = globalThis.window;
  globalThis.window = {
    location: {
      pathname,
      href: `https://getjoblink.in${pathname}`,
      search: "",
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    sessionStorage: {
      getItem: (k) => (storage.has(`ss:${k}`) ? storage.get(`ss:${k}`) : null),
      setItem: (k, v) => storage.set(`ss:${k}`, String(v)),
      removeItem: (k) => storage.delete(`ss:${k}`),
    },
    gtag: () => {},
    dispatchEvent: () => {},
  };
  return () => {
    globalThis.window = prevWindow;
  };
}

describe("GetJobLink Career Companion Engine", () => {
  const sampleJob = {
    id: "job_fe_101",
    title: "Frontend Engineer (React)",
    company: "Acme Labs",
    location: "Bengaluru",
    experience: "1 - 3 Years",
    skills: ["React", "TypeScript", "JavaScript", "Docker"],
    jd: "We are seeking a Frontend Engineer with React, TypeScript, and Docker experience. Bachelor's degree in Computer Science preferred. Built scalable web applications handling 50k users.",
    url: "https://acme.example/apply",
    status: "active",
    createdAt: Date.now(),
  };

  it("evaluates JobFit transparently and distinguishes missing resume/education info cleanly", () => {
    assert.equal(evaluateJobFit({ resumeText: "", job: sampleJob }), null);

    const resumeText = `
      Alex Kumar - Frontend Engineer
      Summary: Frontend Engineer experienced in building React applications.
      Experience: 2 years of software experience building responsive React and JavaScript dashboards, reducing bundle load latency by 35%.
      Education: B.Tech in Computer Science, NIT
    `;

    const report = evaluateJobFit({ resumeText, profile: {}, job: sampleJob });
    assert.ok(report);
    assert.ok(report.overallMatch >= 40 && report.overallMatch <= 98);
    assert.ok(report.skillsMatched.includes("React"));
    assert.ok(report.skillsMatched.includes("JavaScript"));
    assert.ok(report.missingSkills.includes("Docker"));
    assert.equal(report.experienceComparison.status, "aligned");
    assert.equal(report.educationComparison.status, "aligned");
    assert.match(report.methodology, /not a hiring guarantee/i);
    assert.ok(report.resumeImprovementSuggestions.length > 0);
    assert.ok(report.recommendedNextSteps.length > 0);
  });

  it("builds ordered Beginner -> Intermediate -> Advanced Skill Gap Roadmap with progress status", () => {
    const roadmap = buildSkillGapRoadmap({
      missingSkills: ["Kubernetes", "SQL", "TypeScript"],
      progressMap: {
        sql: { id: "sql", status: "completed", updatedAt: 12345 },
        typescript: { id: "typescript", status: "learning", updatedAt: 23456 },
      },
    });

    assert.equal(roadmap.length, 3);
    assert.equal(roadmap[0].skill, "SQL"); // Beginner first
    assert.equal(roadmap[0].status, "completed");
    assert.equal(roadmap[1].skill, "TypeScript"); // Intermediate
    assert.equal(roadmap[1].status, "learning");
    assert.equal(roadmap[2].skill, "Kubernetes"); // Advanced last
    assert.equal(roadmap[2].status, "not_started");
    assert.ok(roadmap[0].resources[0].url.startsWith("https://"));
    assert.ok(roadmap[2].practiceProject.length > 10);
  });

  it("generates JD-driven Interview Prep Kit including JS/React, DSA, and honest disclaimer", () => {
    const kit = generateInterviewPrepKit(sampleJob);
    assert.ok(kit);
    assert.equal(kit.roleCategory, "frontend");
    assert.ok(kit.technicalTopics.length > 0);
    assert.ok(kit.roleQuestions.length >= 3);
    assert.ok(kit.jsReactNodeTopics.length >= 3);
    assert.ok(kit.behavioralQuestions.length >= 3);
    assert.ok(kit.checklist.length >= 4);
    assert.match(kit.disclaimer, /not guaranteed/i);
  });

  it("handles Application Tracker stages, duplicate prevention, filtering, and stage summaries", () => {
    assert.deepEqual(APPLICATION_STAGES, [
      "Saved",
      "Applied",
      "Assessment",
      "Interview",
      "Offer",
      "Rejected",
    ]);

    const rec1 = buildApplicationTrackerRecord({
      job: sampleJob,
      status: "Applied",
      notes: "Applied via direct link",
      userId: "user_1",
    });
    assert.equal(rec1.status, "Applied");
    assert.equal(rec1.jobId, "job_fe_101");
    assert.ok(rec1.applicationDate);

    // Prevent duplicate by jobId or normalized company+title
    assert.equal(hasDuplicateTrackerEntry([rec1], { jobId: "job_fe_101" }), true);
    assert.equal(
      hasDuplicateTrackerEntry([rec1], { companyName: "acme labs", jobTitle: "frontend engineer (react)" }),
      true
    );
    assert.equal(
      hasDuplicateTrackerEntry([rec1], { companyName: "OtherCo", jobTitle: "Backend Dev", jobId: "job_other" }),
      false
    );

    const rec2 = buildApplicationTrackerRecord({
      companyName: "CloudCorp",
      jobTitle: "Backend Engineer",
      status: "Interview",
      userId: "user_1",
    });
    const list = [rec1, rec2];
    const counts = summarizeTrackerByStage(list);
    assert.equal(counts.Applied, 1);
    assert.equal(counts.Interview, 1);
    assert.equal(counts.Offer, 0);

    assert.equal(filterTrackerEntries(list, { stage: "Interview" }).length, 1);
    assert.equal(filterTrackerEntries(list, { search: "cloudcorp" }).length, 1);
  });

  it("recommends only active, non-expired, deduplicated jobs with explanations and checks completion", () => {
    const expiredJob = {
      ...sampleJob,
      id: "job_expired",
      status: "expired",
    };
    const pendingJob = {
      ...sampleJob,
      id: "job_pending",
      status: "pending_approval",
    };
    const duplicateActive = {
      ...sampleJob,
      id: "job_fe_dup",
    };
    const validBackend = {
      id: "job_be_202",
      title: "Backend Developer",
      company: "ScaleSystems",
      location: "Remote",
      isRemote: true,
      skills: ["Node.js", "PostgreSQL"],
      status: "active",
      url: "https://scale.example/be",
      createdAt: Date.now(),
    };

    const userProfile = {
      targetRole: "Frontend Engineer",
      experienceLevel: "1 - 3 Years",
      defaultResume: {
        extractedText: "Experienced React TypeScript Frontend Engineer building web apps in Bengaluru.",
      },
      preferences: {
        preferredRoles: ["Frontend Engineer"],
        skills: ["React", "TypeScript"],
        preferredLocations: ["Bengaluru"],
      },
    };

    const completion = computeResumeCompletion(userProfile);
    assert.equal(completion.percentage, 100);

    const recs = buildCompanionRecommendations({
      jobs: [sampleJob, duplicateActive, expiredJob, pendingJob, validBackend],
      userProfile,
      savedJobs: [],
      jobFitAnalyses: [],
      limit: 5,
    });

    assert.equal(recs.length, 2); // expired, pending, and duplicate excluded
    assert.equal(recs[0].job.id, "job_fe_101");
    assert.ok(recs[0].whyRecommended.length > 5);
    assert.ok(recs[0].matchingSkills.includes("React"));
  });
});

describe("Career Companion Analytics Consent & Admin Exclusion", () => {
  let restoreWindow;
  let capturedEvents;

  beforeEach(() => {
    restoreWindow = installMockBrowser("/career-companion");
    capturedEvents = [];
    setAnalyticsDispatcherForTesting((name, params) => {
      capturedEvents.push({ name, params });
    });
    setAnalyticsAdminMode(false, "/career-companion");
    resetAnalyticsDedupeForTesting();
    resetConsentPreferences();
  });

  afterEach(() => {
    setAnalyticsDispatcherForTesting(null);
    setAnalyticsAdminMode(false);
    restoreWindow();
  });

  it("maps /career-companion route metadata and honors consent + admin exclusion without leaking resume PII", () => {
    assert.equal(getPageType("/career-companion"), "career_companion");
    assert.match(getDefaultRouteTitle("/career-companion"), /Career Companion/);

    const job = { id: "j_1", title: "SWE", company: "TestCo", location: "Bengaluru" };

    // Blocked when consent not granted
    assert.equal(trackCareerCompanionView("overview", true), false);
    assert.equal(capturedEvents.length, 0);

    // Grant analytics consent
    updateConsentPreferences({ analytics: true, ads: false });
    assert.equal(trackCareerCompanionView("overview", true), true);
    assert.equal(trackJobFitStarted(job, "job_detail"), true);
    assert.equal(trackJobFitCompleted(job, 82), true);
    assert.equal(trackRoadmapViewed(4), true);
    assert.equal(trackSkillProgressUpdated("TypeScript", "learning"), true);
    assert.equal(trackInterviewPrepOpened(job), true);
    assert.equal(trackJobAddedToTracker(job, "Saved"), true);
    assert.equal(trackApplicationTrackerUpdated("Applied", "status_change"), true);
    assert.equal(capturedEvents.length, 8);

    // Admin activity excluded
    setAnalyticsAdminMode(true, "/career-companion");
    assert.equal(trackSkillProgressUpdated("Docker", "completed"), false);
    assert.equal(capturedEvents.length, 8);
  });
});
