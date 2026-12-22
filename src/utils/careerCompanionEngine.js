/**
 * GetJobLink Career Companion Engine
 *
 * Pure, deterministic helpers for:
 * 1. JobFit (Resume vs Job Description suitability analysis)
 * 2. Skill Gap Roadmap with curated free learning resources & practice projects
 * 3. Interview Preparation Kit tailored to the actual job & JD
 * 4. Application Tracker normalization, duplicate prevention, filtering & summaries
 * 5. Personalized Job Recommendations over active, non-expired listings
 */

import { calculateAtsMatch, detectRoleCategory, extractJdKeywords } from "./atsAdvisor.js";
import { getJobDescription, getJobSkills, isRemoteJob } from "./jobClassification.js";
import { extractSkillsFromText } from "./jobFetchEngine.js";
import { areSkillsMatching, calculateJobMatch, extractJobSkills, normalizeToken } from "./jobMatchEngine.js";
import { isJobExpired } from "./seoHelpers.js";

export const APPLICATION_STAGES = [
  "Saved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
];

export const SKILL_PROGRESS_STATUSES = [
  { id: "not_started", label: "Not started" },
  { id: "learning", label: "Learning" },
  { id: "completed", label: "Completed" },
];

export const VERIFIED_SKILL_RESOURCES = {
  react: {
    level: "Intermediate",
    resources: [
      { title: "React Official Learn Docs", url: "https://react.dev/learn", provider: "react.dev" },
      { title: "MDN Getting Started with React", url: "https://developer.mozilla.org/en-US/docs/Learn/Tools_and_testing/Client-side_JavaScript_frameworks/React_getting_started", provider: "MDN Web Docs" },
    ],
    project: "Build a filterable job tracker UI using hooks, URL search params, and optimistic local state.",
  },
  javascript: {
    level: "Beginner",
    resources: [
      { title: "MDN JavaScript Guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide", provider: "MDN Web Docs" },
      { title: "JavaScript.info Modern Tutorial", url: "https://javascript.info/", provider: "JavaScript.info" },
    ],
    project: "Implement debounced search, async retry queue, and event-loop exercises in vanilla JS.",
  },
  typescript: {
    level: "Intermediate",
    resources: [
      { title: "TypeScript Official Handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html", provider: "typescriptlang.org" },
      { title: "Total TypeScript Beginners Guide", url: "https://www.totaltypescript.com/tutorials/beginners-typescript", provider: "Total TypeScript" },
    ],
    project: "Type-safe REST API client and discriminated-union state machine for form validation.",
  },
  node: {
    level: "Intermediate",
    resources: [
      { title: "Node.js Official Learn Guides", url: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs", provider: "nodejs.org" },
      { title: "Express / Node Architecture Guide (MDN)", url: "https://developer.mozilla.org/en-US/docs/Learn/Server-side/Express_Nodejs", provider: "MDN Web Docs" },
    ],
    project: "Create a rate-limited REST API with JWT verification, structured logging, and integration tests.",
  },
  python: {
    level: "Beginner",
    resources: [
      { title: "Python Official Tutorial", url: "https://docs.python.org/3/tutorial/", provider: "docs.python.org" },
      { title: "FastAPI Official Tutorial", url: "https://fastapi.tiangolo.com/tutorial/", provider: "FastAPI" },
    ],
    project: "Build an async data ingestion & validation CLI + FastAPI service with pytest unit tests.",
  },
  java: {
    level: "Intermediate",
    resources: [
      { title: "Dev.java Official Learning Path", url: "https://dev.java/learn/", provider: "dev.java" },
      { title: "Spring Boot Guides", url: "https://spring.io/guides", provider: "spring.io" },
    ],
    project: "Build a Spring Boot service with pagination, transactional service layer, and JUnit tests.",
  },
  sql: {
    level: "Beginner",
    resources: [
      { title: "PostgreSQL Official Tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html", provider: "postgresql.org" },
      { title: "SQLBolt Interactive Lessons", url: "https://sqlbolt.com/", provider: "SQLBolt" },
    ],
    project: "Design a normalized schema with composite indexes, CTEs, and EXPLAIN ANALYZE benchmarks.",
  },
  docker: {
    level: "Intermediate",
    resources: [
      { title: "Docker Get Started Workshop", url: "https://docs.docker.com/get-started/", provider: "docs.docker.com" },
    ],
    project: "Multi-stage Dockerfile for a React + Node service with non-root user and Docker Compose.",
  },
  kubernetes: {
    level: "Advanced",
    resources: [
      { title: "Kubernetes Official Basics", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/", provider: "kubernetes.io" },
    ],
    project: "Deploy a stateless API with liveness/readiness probes, ConfigMaps, and horizontal autoscaling locally on minikube/kind.",
  },
  aws: {
    level: "Intermediate",
    resources: [
      { title: "AWS Skill Builder Free Digital Training", url: "https://explore.skillbuilder.aws/learn", provider: "AWS Skill Builder" },
    ],
    project: "Deploy a static web app + serverless API with least-privilege IAM roles and CloudWatch logs.",
  },
  git: {
    level: "Beginner",
    resources: [
      { title: "Pro Git Book (Free)", url: "https://git-scm.com/book/en/v2", provider: "git-scm.com" },
    ],
    project: "Practice interactive rebase, bisect debugging, and clean PR history on a sample repo.",
  },
  system_design: {
    level: "Advanced",
    resources: [
      { title: "System Design Primer (GitHub)", url: "https://github.com/donnemartin/system-design-primer", provider: "GitHub Open Source" },
      { title: "roadmap.sh System Design", url: "https://roadmap.sh/system-design", provider: "roadmap.sh" },
    ],
    project: "Draft an architecture spec for a URL shortener or job alert dispatcher covering caching, rate limits, and idempotency.",
  },
  dsa: {
    level: "Intermediate",
    resources: [
      { title: "NeetCode Roadmap", url: "https://neetcode.io/roadmap", provider: "neetcode.io" },
      { title: "Visualgo Algorithm Visualizations", url: "https://visualgo.net/en", provider: "VisuAlgo" },
    ],
    project: "Solve 2 problems per core pattern (Two Pointers, Sliding Window, BFS/DFS, Binary Search) with time/space notes.",
  },
  redis: {
    level: "Advanced",
    resources: [
      { title: "Redis Official Docs", url: "https://redis.io/docs/latest/", provider: "redis.io" },
    ],
    project: "Implement cache-aside lookup and sliding-window rate limiter backed by Redis TTL keys.",
  },
  kafka: {
    level: "Advanced",
    resources: [
      { title: "Apache Kafka Documentation", url: "https://kafka.apache.org/documentation/", provider: "kafka.apache.org" },
    ],
    project: "Build a producer/consumer pipeline handling idempotent retries and dead-letter topics.",
  },
  graphql: {
    level: "Intermediate",
    resources: [
      { title: "GraphQL Official Learn", url: "https://graphql.org/learn/", provider: "graphql.org" },
    ],
    project: "Build a typed GraphQL schema with DataLoader batching to prevent N+1 queries.",
  },
  nextjs: {
    level: "Intermediate",
    resources: [
      { title: "Next.js Official Learn Course", url: "https://nextjs.org/learn", provider: "nextjs.org" },
    ],
    project: "Create an SSR job directory page with dynamic metadata and route-level caching.",
  },
  tailwind: {
    level: "Beginner",
    resources: [
      { title: "Tailwind CSS Official Docs", url: "https://tailwindcss.com/docs", provider: "tailwindcss.com" },
    ],
    project: "Build a responsive SaaS dashboard shell supporting mobile drawers and dark mode.",
  },
  testing: {
    level: "Intermediate",
    resources: [
      { title: "Playwright Official Docs", url: "https://playwright.dev/docs/intro", provider: "playwright.dev" },
      { title: "Testing Library Intro", url: "https://testing-library.com/docs/", provider: "testing-library.com" },
    ],
    project: "Write automated regression tests covering form validation, auth guards, and edge cases.",
  },
  rest_api: {
    level: "Beginner",
    resources: [
      { title: "roadmap.sh Backend Guide", url: "https://roadmap.sh/backend", provider: "roadmap.sh" },
    ],
    project: "Design clean REST endpoints with proper HTTP status codes, pagination, and OpenAPI schema.",
  },
};

function parseYearsRange(raw = "") {
  const str = String(raw || "").toLowerCase().trim();
  if (!str) return null;
  if (str.includes("fresher") || str.includes("intern") || str.includes("entry") || str.includes("0-1") || str.includes("0 - 1")) {
    return { min: 0, max: 1, label: raw };
  }
  const rangeMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    return { min: Number(rangeMatch[1]), max: Number(rangeMatch[2]), label: raw };
  }
  const singleMatch = str.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:yrs?|years?)/);
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    return { min: val, max: str.includes("+") ? val + 5 : val, label: raw };
  }
  if (/^\d+$/.test(str)) {
    const val = Number(str);
    return { min: val, max: val, label: `${val} years` };
  }
  return null;
}

function estimateResumeExperienceYears(resumeText = "", profile = {}) {
  const profileRange = parseYearsRange(profile?.experienceLevel || "");
  const text = String(resumeText || "");
  const explicitMatch = text.match(/(\d+(?:\.\d+)?)\s*\+?\s*years?\s+of\s+(?:software|engineering|industry|work|relevant)?\s*experience/i);
  if (explicitMatch) {
    const yrs = Number(explicitMatch[1]);
    return { years: yrs, source: "resume_text" };
  }

  // Count year ranges like 2022 - 2024 or 2023 - Present
  const currentYear = new Date().getFullYear();
  const yearSpans = [...text.matchAll(/\b(20\d{2})\s*[-–to]+\s*(20\d{2}|present|current)\b/gi)];
  if (yearSpans.length > 0) {
    let total = 0;
    yearSpans.slice(0, 5).forEach((m) => {
      const start = Number(m[1]);
      const end = /present|current/i.test(m[2]) ? currentYear : Number(m[2]);
      if (end >= start && end - start <= 15) {
        total += Math.max(0.5, end - start);
      }
    });
    if (total > 0) {
      return { years: Math.min(20, Math.round(total * 10) / 10), source: "resume_timeline" };
    }
  }

  if (/\bintern\b|\binternship\b/i.test(text) && !/\bsenior\b|\blead\b/i.test(text)) {
    return { years: 0.5, source: "resume_internship_signal" };
  }

  if (profileRange) {
    return { years: profileRange.min, source: "profile_preference" };
  }
  return { years: null, source: "not_detected" };
}

function extractResumeBulletsPreview(resumeText = "") {
  const lines = String(resumeText || "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 24 && l.length <= 220);

  const actionLine = /^(?:[•\-*]|\w+ed\b)/i;
  const relevant = lines.filter((l) => actionLine.test(l) || /\b(react|node|python|java|api|sql|aws|docker|built|developed|engineered|designed|optimized)\b/i.test(l));
  return relevant.slice(0, 4);
}

function evaluateEducationComparison(resumeText = "", job = {}) {
  const jdText = `${job.title || ""} ${getJobDescription(job)}`.toLowerCase();
  const rLower = String(resumeText || "").toLowerCase();

  let jdRequirement = "Not specified in job description";
  if (/\b(ph\.?d|doctorate)\b/i.test(jdText)) {
    jdRequirement = "PhD / Doctorate preferred or required";
  } else if (/\b(m\.?tech|master'?s|m\.?s\.?\b|mca)\b/i.test(jdText)) {
    jdRequirement = "Master's or Bachelor's in CS / Engineering mentioned";
  } else if (/\b(b\.?tech|b\.?e\b|bachelor|graduate|computer science|degree)\b/i.test(jdText)) {
    jdRequirement = "Bachelor's degree (CS / IT / Engineering or equivalent) mentioned";
  }

  let resumeEducation = "Not detected in resume text";
  let status = jdRequirement.startsWith("Not specified") ? "not_specified" : "missing_info";

  if (/\b(ph\.?d|doctorate)\b/i.test(rLower)) {
    resumeEducation = "Doctorate (PhD) detected in resume";
    status = "aligned";
  } else if (/\b(m\.?tech|master|m\.?s\.?\b|mca)\b/i.test(rLower)) {
    resumeEducation = "Master's degree detected in resume";
    status = "aligned";
  } else if (/\b(b\.?tech|b\.?e\b|b\.?sc|bca|bachelor|university|college|computer science)\b/i.test(rLower)) {
    resumeEducation = "Bachelor's / University CS background detected in resume";
    status = "aligned";
  }

  return {
    jdRequirement,
    resumeEducation,
    status,
  };
}

/**
 * Evaluates full JobFit analysis for a candidate resume against a specific job posting.
 * Transparently explains score methodology and never presents output as a hiring guarantee.
 */
export function evaluateJobFit({ resumeText = "", profile = {}, job = null } = {}) {
  if (!job || !resumeText || String(resumeText).trim().length < 30) {
    return null;
  }

  const cleanResume = String(resumeText).trim();
  const atsResult = calculateAtsMatch(cleanResume, job);
  const jdSkills = extractJobSkills(job);
  const resumeExtractedSkills = extractSkillsFromText(cleanResume);
  const profileSkills = Array.isArray(profile?.skills)
    ? profile.skills
    : Array.isArray(profile?.preferences?.skills)
    ? profile.preferences.skills
    : [];
  const candidateSkills = Array.from(new Set([...resumeExtractedSkills, ...profileSkills]));

  const skillsMatched = [];
  const missingSkills = [];

  const targetSkills = jdSkills.length > 0 ? jdSkills : extractJdKeywords(job);
  targetSkills.forEach((reqSkill) => {
    const cleanLower = String(reqSkill || "").toLowerCase();
    const hitInResume =
      cleanResume.toLowerCase().includes(cleanLower) ||
      candidateSkills.some((cs) => areSkillsMatching(cs, reqSkill));
    if (hitInResume) {
      skillsMatched.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  });

  const skillCoverageScore =
    targetSkills.length > 0
      ? Math.round((skillsMatched.length / targetSkills.length) * 100)
      : atsResult.keywordMatch?.score || 60;

  // Experience comparison
  const jdExpRange = parseYearsRange(job.experience || job.experienceLevel || "");
  const candExp = estimateResumeExperienceYears(cleanResume, profile);
  let experienceScore;
  let experienceStatus;
  let experienceSummary;

  if (jdExpRange && candExp.years !== null) {
    if (candExp.years >= jdExpRange.min && candExp.years <= jdExpRange.max + 2) {
      experienceScore = 95;
      experienceStatus = "aligned";
      experienceSummary = `Estimated ${candExp.years} yrs aligns with required "${jdExpRange.label}".`;
    } else if (candExp.years > jdExpRange.max + 2) {
      experienceScore = 85;
      experienceStatus = "exceeds";
      experienceSummary = `Estimated ${candExp.years} yrs exceeds "${jdExpRange.label}". Highlight mentorship & scope.`;
    } else if (candExp.years + 0.7 >= jdExpRange.min) {
      experienceScore = 75;
      experienceStatus = "close";
      experienceSummary = `Estimated ${candExp.years} yrs is close to "${jdExpRange.label}". Emphasize production impact.`;
    } else {
      experienceScore = 45;
      experienceStatus = "stretch";
      experienceSummary = `Estimated ${candExp.years} yrs is below "${jdExpRange.label}" — this may be a stretch role unless internships/projects bridge the gap.`;
    }
  } else if (!jdExpRange) {
    experienceScore = 75;
    experienceStatus = "not_specified";
    experienceSummary = "This listing does not state strict years of experience.";
  } else {
    experienceScore = 60;
    experienceStatus = "insufficient_data";
    experienceSummary = `Job asks for "${jdExpRange.label}", while exact experience dates/years were not clearly found in your resume text.`;
  }

  const educationComparison = evaluateEducationComparison(cleanResume, job);
  const roleAndEduScore = Math.round(
    (atsResult.roleAlignment?.score || 60) * 0.75 +
      (educationComparison.status === "aligned" ? 100 : educationComparison.status === "not_specified" ? 75 : 50) * 0.25
  );

  const overallMatch = Math.min(
    98,
    Math.max(
      15,
      Math.round(
        skillCoverageScore * 0.40 +
          atsResult.score * 0.25 +
          experienceScore * 0.20 +
          roleAndEduScore * 0.15
      )
    )
  );

  const relevantExperience = extractResumeBulletsPreview(cleanResume);

  const resumeImprovementSuggestions = [...(atsResult.improvements || [])];
  if (missingSkills.length > 0 && resumeImprovementSuggestions.length < 5) {
    resumeImprovementSuggestions.push(
      `Only add missing skills (${missingSkills.slice(0, 4).join(", ")}) if you genuinely have experience or completed projects with them.`
    );
  }
  if (educationComparison.status === "missing_info") {
    resumeImprovementSuggestions.push(
      "Add your Education section clearly so automated ATS parsers can verify degree requirements."
    );
  }

  const recommendedNextSteps = [];
  if (missingSkills.length > 0) {
    recommendedNextSteps.push(`Review your Skill Gap Roadmap for ${missingSkills.slice(0, 3).join(", ")}.`);
  }
  if (atsResult.score < 70) {
    recommendedNextSteps.push("Refine bullet points in Resume Builder with real measurable impact before applying.");
  }
  recommendedNextSteps.push("Open the Interview Prep Kit for this role to practice relevant technical and STAR questions.");
  recommendedNextSteps.push("Add this opportunity to your Application Tracker to keep notes and follow-ups organized.");

  return {
    jobId: job.id,
    jobTitle: job.title || "Tech Role",
    company: job.company || "Company",
    location: job.location || (isRemoteJob(job) ? "Remote" : "India"),
    roleCategory: atsResult.roleCategory || detectRoleCategory(job),
    roleName: atsResult.roleName || "Software Engineering",
    overallMatch,
    atsScore: atsResult.score,
    skillCoverageScore,
    experienceScore,
    skillsMatched,
    missingSkills,
    relevantKeywords: atsResult.matchedKeywords || [],
    missingKeywords: atsResult.missingKeywords || [],
    relevantExperience,
    experienceComparison: {
      required: jdExpRange?.label || job.experience || "Not specified",
      candidateEstimatedYears: candExp.years,
      candidateSource: candExp.source,
      status: experienceStatus,
      summary: experienceSummary,
    },
    educationComparison,
    resumeImprovementSuggestions,
    recommendedNextSteps,
    strengths: atsResult.strengths || [],
    methodology:
      "Weighted evaluation: Skills Coverage (40%) + Role-Wise ATS & Impact Score (25%) + Experience Alignment (20%) + Role & Education Alignment (15%). This is an informational readiness indicator — not a hiring guarantee.",
    analyzedAt: Date.now(),
  };
}

function lookupVerifiedResource(skillName = "") {
  const norm = normalizeToken(skillName);
  if (!norm) return null;

  const aliases = [
    ["react", ["react", "reactjs", "react.js"]],
    ["javascript", ["javascript", "js", "ecmascript"]],
    ["typescript", ["typescript", "ts"]],
    ["node", ["node", "nodejs", "node.js", "express"]],
    ["python", ["python", "django", "fastapi"]],
    ["java", ["java", "spring", "spring boot"]],
    ["sql", ["sql", "postgresql", "mysql", "postgres", "database"]],
    ["docker", ["docker", "container"]],
    ["kubernetes", ["kubernetes", "k8s", "helm"]],
    ["aws", ["aws", "cloud", "azure", "gcp"]],
    ["git", ["git", "github"]],
    ["system_design", ["system design", "microservices", "architecture", "distributed"]],
    ["dsa", ["dsa", "data structures", "algorithms"]],
    ["redis", ["redis", "cache"]],
    ["kafka", ["kafka", "rabbitmq", "messaging"]],
    ["graphql", ["graphql"]],
    ["nextjs", ["next", "nextjs", "next.js"]],
    ["tailwind", ["tailwind", "css", "css3"]],
    ["testing", ["testing", "jest", "playwright", "cypress", "selenium"]],
    ["rest_api", ["rest", "restful", "api"]],
  ];

  for (const [key, tokens] of aliases) {
    if (tokens.some((tok) => norm === tok || norm.includes(tok))) {
      return VERIFIED_SKILL_RESOURCES[key];
    }
  }
  return null;
}

export function slugifySkillId(skill = "") {
  return String(skill || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "skill";
}

/**
 * Generates an ordered, actionable Skill Gap Roadmap with Beginner -> Intermediate -> Advanced steps.
 */
export function buildSkillGapRoadmap({ missingSkills = [], roleCategory = "general", progressMap = {} } = {}) {
  const fallbackByRole = {
    frontend: ["TypeScript", "React", "Testing", "System Design"],
    backend: ["SQL", "Node.js", "Docker", "Redis", "System Design"],
    ai_ml: ["Python", "SQL", "Docker", "REST API"],
    data: ["SQL", "Python", "Docker", "AWS"],
    devops_cloud: ["Git", "Docker", "AWS", "Kubernetes"],
    general: ["Git", "SQL", "DSA", "System Design"],
  };

  const uniqueInput = [];
  const seen = new Set();
  const sourceList =
    Array.isArray(missingSkills) && missingSkills.length > 0
      ? missingSkills
      : fallbackByRole[roleCategory] || fallbackByRole.general;

  sourceList.forEach((raw) => {
    const clean = String(raw || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    uniqueInput.push(clean);
  });

  const levelRank = { Beginner: 1, Intermediate: 2, Advanced: 3 };

  const items = uniqueInput.map((skill) => {
    const id = slugifySkillId(skill);
    const meta = lookupVerifiedResource(skill);
    const level = meta?.level || "Intermediate";
    const resources = meta?.resources || [
      {
        title: `${skill} Guides on roadmap.sh`,
        url: "https://roadmap.sh/",
        provider: "roadmap.sh",
      },
      {
        title: `Search ${skill} Docs on MDN`,
        url: "https://developer.mozilla.org/en-US/",
        provider: "MDN Web Docs",
      },
    ];
    const practiceProject =
      meta?.project ||
      `Build a small verifiable GitHub mini-project applying ${skill} with README documentation and tests.`;

    const savedProgress = progressMap[id];
    const status =
      savedProgress && ["not_started", "learning", "completed"].includes(savedProgress.status)
        ? savedProgress.status
        : "not_started";

    return {
      id,
      skill,
      level,
      resources,
      practiceProject,
      status,
      updatedAt: savedProgress?.updatedAt || null,
    };
  });

  items.sort((a, b) => (levelRank[a.level] || 2) - (levelRank[b.level] || 2));

  return items.map((item, idx) => ({
    ...item,
    order: idx + 1,
  }));
}

/**
 * Generates an Interview Preparation Kit grounded in the actual job description and role.
 * Does not claim generated questions will appear verbatim in any interview.
 */
export function generateInterviewPrepKit(job = null) {
  if (!job) {
    return null;
  }

  const category = detectRoleCategory(job);
  const jdText = `${job.title || ""} ${getJobSkills(job).join(" ")} ${getJobDescription(job)}`.toLowerCase();
  const keywords = extractJdKeywords(job);
  const isFresher = /fresher|0\s*-\s*1|intern|graduate|entry/i.test(`${job.title || ""} ${job.experience || ""}`);

  const hasJsReactNode = /\b(javascript|typescript|react|next\.?js|node\.?js|express|frontend|full[\s-]?stack)\b/i.test(jdText) || category === "frontend";
  const hasDsa = isFresher || /\b(dsa|algorithm|data structure|coding round|problem solving|leetcode|software engineer|sde)\b/i.test(jdText);
  const hasSystemDesign = !isFresher || /\b(system design|scalable|distributed|microservices|caching|kafka|architecture|senior)\b/i.test(jdText);

  const technicalTopics = keywords.slice(0, 8);
  if (technicalTopics.length === 0) {
    technicalTopics.push("Core Programming Fundamentals", "REST APIs", "Database Queries", "Git Workflows");
  }

  const roleQuestionsByCategory = {
    frontend: [
      "How does React reconciliation work, and when would you avoid premature memoization?",
      "Explain Core Web Vitals (LCP, INP, CLS) and practical ways you would optimize a slow job listing page.",
      "How do you handle race conditions cleanly when rapid search/filter requests resolve out of order?",
      "Compare client-side rendering, SSR, and static pre-rendering for SEO-heavy pages.",
    ],
    backend: [
      "How do you design idempotent API endpoints so retries never create duplicate database records?",
      "Explain database indexing trade-offs and how you would diagnose a slow SQL or Firestore query.",
      "When would you use Redis caching or an async queue vs synchronous request handling?",
      "How do you enforce authentication, authorization, and rate limiting at API boundaries?",
    ],
    data: [
      "How do you design incremental ETL/ELT pipelines to handle late-arriving or duplicate records?",
      "Explain partitioning, clustering, and avoiding full-table scans in analytical warehouses.",
      "Compare star schema vs denormalized tables for dashboard query latency.",
    ],
    devops_cloud: [
      "Walk through zero-downtime deployment strategies (blue/green, canary) and rollback triggers.",
      "How do Kubernetes readiness vs liveness probes prevent cascading failures during startup?",
      "How do you scope least-privilege IAM roles and keep secrets out of CI logs and bundles?",
    ],
    ai_ml: [
      "How do you evaluate a RAG pipeline for retrieval precision and hallucination rate?",
      "Compare chunking strategies, hybrid search, and prompt-caching trade-offs for production latency.",
      "How do you guard against prompt injection and PII leakage in LLM workflows?",
    ],
    general: [
      "Walk through a production bug or performance bottleneck you diagnosed end-to-end.",
      "How do you structure modular code and automated tests so changes remain safe under tight deadlines?",
      "Explain REST vs GraphQL and how you handle error states cleanly on both client and server.",
    ],
  };

  const jsReactNodeTopics = hasJsReactNode
    ? [
        "JavaScript Event Loop: microtasks vs macrotasks, closures, and async/await error handling",
        "React State & Effects: dependency arrays, cleanup functions, stale closures, and controlled forms",
        "Web Security & Performance: XSS sanitization, code splitting, debouncing, and bundle trimming",
        ...(jdText.includes("node")
          ? ["Node.js Runtime: streams, backpressure, Express middleware, and connection pooling"]
          : []),
      ]
    : [];

  const dsaRecommendations = hasDsa
    ? [
        "Arrays & Hash Maps: frequency counting, two-sum variants, and sliding window substrings",
        "Trees & Graphs: BFS shortest path, DFS cycle detection, and topological dependencies",
        "Binary Search & Sorting: search on answer space and interval merging",
        "Practice explaining time/space complexity aloud before writing code",
      ]
    : [];

  const systemDesignTopics = hasSystemDesign
    ? [
        "High-level API contract design, pagination strategies (cursor vs offset), and idempotency keys",
        "Caching layers (CDN, Redis read-through) & cache invalidation strategies",
        "Database schema modeling, read replicas, and async worker queues for email/webhooks",
        "Observability: structured logs, p95 latency alerts, and graceful degradation",
      ]
    : [];

  const behavioralQuestions = [
    `Why are you interested in this ${job.title || "engineering"} role at ${job.company || "the company"}?`,
    "Describe a time you disagreed on a technical approach — how did you evaluate trade-offs and resolve it?",
    "Tell me about a mistake or broken deployment you owned, fixed, and prevented from recurring.",
    "Share an example where you had to learn an unfamiliar tool or codebase quickly to ship on time.",
  ];

  const checklist = [
    "Re-read the job description and align 2–3 real projects you can explain in depth.",
    "Prepare a concise 60-second self-introduction tailored to this role.",
    "Review core technical concepts and missing JD keywords honestly (know what you know and what you're learning).",
    "Practice coding/whiteboarding cleanly while narrating edge cases.",
    "Write down 2 thoughtful questions to ask the interviewer about engineering workflows or team goals.",
  ];

  return {
    jobId: job.id,
    jobTitle: job.title || "Tech Role",
    company: job.company || "Company",
    roleCategory: category,
    technicalTopics,
    roleQuestions: roleQuestionsByCategory[category] || roleQuestionsByCategory.general,
    jsReactNodeTopics,
    dsaRecommendations,
    systemDesignTopics,
    behavioralQuestions,
    checklist,
    disclaimer:
      "Preparation topics and practice questions are structured from the public job description to guide your study — they are not guaranteed to appear in the actual interview.",
  };
}

/**
 * Normalizes and builds an Application Tracker record cleanly.
 */
export function buildApplicationTrackerRecord({
  job = null,
  companyName = "",
  jobTitle = "",
  jobUrl = "",
  location = "",
  status = "Saved",
  applicationDate = "",
  notes = "",
  followUpDate = "",
  userId = "",
} = {}) {
  const validStage = APPLICATION_STAGES.includes(status) ? status : "Saved";
  const resolvedCompany = String(job?.company || companyName || "Company").trim();
  const resolvedTitle = String(job?.title || jobTitle || "Tech Role").trim();
  const resolvedUrl = String(job?.applyUrl || job?.applicationUrl || job?.url || jobUrl || "").trim();
  const resolvedJobId = job?.id ? String(job.id).trim() : "";

  const slugBase = resolvedJobId
    ? `job_${resolvedJobId}`
    : `custom_${resolvedCompany.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${resolvedTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")}`.slice(0, 80);

  const nowIso = new Date().toISOString();
  return {
    id: slugBase,
    jobId: resolvedJobId,
    ...(userId ? { userId } : {}),
    companyName: resolvedCompany,
    jobTitle: resolvedTitle,
    jobUrl: resolvedUrl,
    location: String(job?.location || location || "").trim(),
    status: validStage,
    applicationDate: applicationDate || (validStage === "Applied" ? nowIso.split("T")[0] : ""),
    notes: String(notes || "").slice(0, 2000),
    followUpDate: followUpDate || "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/**
 * Checks whether a candidate already has this job in their Application Tracker.
 */
export function hasDuplicateTrackerEntry(existingEntries = [], candidate = {}) {
  const targetJobId = String(candidate.jobId || candidate.id || "").trim();
  const targetCompany = String(candidate.companyName || candidate.company || "").toLowerCase().trim();
  const targetTitle = String(candidate.jobTitle || candidate.title || "").toLowerCase().trim();

  return (existingEntries || []).some((entry) => {
    if (!entry) return false;
    if (targetJobId && entry.jobId && String(entry.jobId).trim() === targetJobId) {
      return true;
    }
    if (
      targetCompany &&
      targetTitle &&
      String(entry.companyName || "").toLowerCase().trim() === targetCompany &&
      String(entry.jobTitle || "").toLowerCase().trim() === targetTitle
    ) {
      return true;
    }
    return false;
  });
}

export function summarizeTrackerByStage(entries = []) {
  const counts = {};
  APPLICATION_STAGES.forEach((s) => {
    counts[s] = 0;
  });
  (entries || []).forEach((e) => {
    if (counts[e?.status] !== undefined) {
      counts[e.status] += 1;
    }
  });
  return counts;
}

export function filterTrackerEntries(entries = [], { stage = "All", search = "" } = {}) {
  const q = String(search || "").toLowerCase().trim();
  return (entries || []).filter((e) => {
    if (!e) return false;
    if (stage && stage !== "All" && e.status !== stage) return false;
    if (q) {
      const hay = `${e.companyName || ""} ${e.jobTitle || ""} ${e.notes || ""} ${e.location || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Computes transparent resume/profile readiness checklist for the Career Companion dashboard.
 */
export function computeResumeCompletion(userProfile = {}) {
  const hasResumeText = Boolean(userProfile?.defaultResume?.extractedText && userProfile.defaultResume.extractedText.trim().length > 40);
  const hasTargetRole = Boolean(
    userProfile?.targetRole || (userProfile?.preferences?.preferredRoles || []).length > 0
  );
  const hasSkills =
    (Array.isArray(userProfile?.skills) && userProfile.skills.length > 0) ||
    (Array.isArray(userProfile?.preferences?.skills) && userProfile.preferences.skills.length > 0);
  const hasExperience = Boolean(userProfile?.experienceLevel || userProfile?.preferences?.experienceLevel);
  const hasLocations =
    Array.isArray(userProfile?.preferences?.preferredLocations) &&
    userProfile.preferences.preferredLocations.length > 0;

  const steps = [
    { key: "resume", label: "Resume Uploaded / Saved", done: hasResumeText },
    { key: "role", label: "Target Role Configured", done: hasTargetRole },
    { key: "skills", label: "Core Skills Listed", done: hasSkills },
    { key: "experience", label: "Experience Level Set", done: hasExperience },
    { key: "location", label: "Preferred Locations / Remote", done: hasLocations },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const percentage = Math.round((completedCount / steps.length) * 100);

  return {
    percentage,
    completedCount,
    totalSteps: steps.length,
    hasResumeText,
    steps,
  };
}

/**
 * Recommends non-expired, approved, deduplicated jobs tailored to the candidate's
 * skills, resume, preferences, saved jobs, and past JobFit analyses.
 */
export function buildCompanionRecommendations({
  jobs = [],
  userProfile = null,
  savedJobs = [],
  jobFitAnalyses = [],
  limit = 6,
} = {}) {
  if (!Array.isArray(jobs) || jobs.length === 0) return [];

  const prefs = userProfile?.preferences || {};
  const resumeText = userProfile?.defaultResume?.extractedText || "";
  const resumeSkills = resumeText ? extractSkillsFromText(resumeText) : [];
  const profileSkills = Array.isArray(userProfile?.skills) ? userProfile.skills : [];
  const prefSkills = Array.isArray(prefs?.skills) ? prefs.skills : [];
  const savedSkills = savedJobs.flatMap((sj) => extractJobSkills(sj)).slice(0, 10);
  const fitMatchedSkills = jobFitAnalyses.flatMap((a) => a.skillsMatched || []).slice(0, 10);

  const mergedSkills = Array.from(
    new Set([...prefSkills, ...profileSkills, ...resumeSkills, ...savedSkills, ...fitMatchedSkills])
  );

  const mergedRoles = Array.from(
    new Set([
      ...(Array.isArray(prefs?.preferredRoles) ? prefs.preferredRoles : []),
      ...(userProfile?.targetRole ? [userProfile.targetRole] : []),
      ...savedJobs.map((s) => s.title).filter(Boolean).slice(0, 3),
    ])
  );

  const effectivePrefs = {
    preferredRoles: mergedRoles,
    skills: mergedSkills,
    preferredLocations: prefs?.preferredLocations || [],
    experienceLevel: prefs?.experienceLevel || userProfile?.experienceLevel || "",
    workMode: prefs?.workMode || "Any",
    jobType: prefs?.jobType || "Full Time",
  };

  const savedIds = new Set(savedJobs.map((s) => s.id || s.jobId).filter(Boolean));
  const seenIds = new Set();
  const seenSignatures = new Set();
  const scored = [];

  for (const job of jobs) {
    if (!job || !job.id) continue;
    const status = String(job.status || "active").toLowerCase();
    if (["pending_approval", "rejected", "closed", "expired", "stale_review", "draft"].includes(status)) {
      continue;
    }
    if (isJobExpired(job)) continue;

    const sig = `${String(job.company || "").toLowerCase().trim()}|${String(job.title || "").toLowerCase().trim()}`;
    if (seenIds.has(job.id) || seenSignatures.has(sig)) continue;
    seenIds.add(job.id);
    seenSignatures.add(sig);

    const match = calculateJobMatch(effectivePrefs, job);
    const savedDomainBoost = savedJobs.some(
      (s) => s.domain && job.domain && s.domain.toLowerCase() === job.domain.toLowerCase()
    )
      ? 4
      : 0;
    const alreadySavedPenalty = savedIds.has(job.id) ? -3 : 0;
    const finalScore = Math.min(99, Math.max(20, match.score + savedDomainBoost + alreadySavedPenalty));

    const matched = match.matchedSkills || [];
    const missing = match.missingSkills || [];

    const reasons = [];
    if (matched.length > 0) {
      reasons.push(`Matches ${matched.slice(0, 3).join(", ")} from your skills/resume`);
    }
    if ((match.breakdown?.role || 0) >= 75 && mergedRoles.length > 0) {
      reasons.push("Aligns with your target role profile");
    }
    if (prefs?.workMode === "Remote" && isRemoteJob(job)) {
      reasons.push("Matches your Remote work mode preference");
    }
    if (reasons.length === 0) {
      reasons.push(match.explanations?.[0] || "Active verified direct-apply listing aligned with your profile");
    }

    scored.push({
      job,
      score: finalScore,
      whyRecommended: reasons.join(" • "),
      matchingSkills: matched,
      missingRequirements: missing,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
