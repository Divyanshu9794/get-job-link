import { isFresherJob, isIndiaJob, isRemoteJob } from "../utils/jobClassification.js";

/**
 * Single source of truth for all programmatic SEO job category pages.
 * Used by SeoJobCategoryPage, internal link modules, prerendering, and sitemap generation.
 */
export const SEO_CATEGORY_ALIASES = {
  engineering: "software-engineer",
  backend: "backend-developer",
  frontend: "frontend-developer",
  react: "react-developer",
  python: "python-developer",
  java: "java-developer",
  nodejs: "nodejs-developer",
  "node-developer": "nodejs-developer",
  fullstack: "full-stack-developer",
  devops: "devops-engineer",
  "fresher-jobs": "fresher",
  "remote-jobs": "remote-tech",
};

export const SEO_CATEGORIES = {
  fresher: {
    slug: "fresher",
    shortLabel: "Fresher SDE Jobs",
    title: "Fresher Software Engineer & Tech Jobs in India (2026)",
    heading: "Verified Fresher Tech Jobs & Graduate Roles",
    metaDescription:
      "Explore verified fresher software engineering jobs and 0-1 year tech opportunities in India. 100% direct company career portals with no application fees.",
    intro:
      "Finding your first software engineering role shouldn't mean wading through spammy aggregators. GetJobLink indexes direct graduate trainee, associate engineer, and 0-1 year developer openings from verified Indian product companies and engineering startups.",
    filterFn: (job) => {
      const exp = String(job.experience || "").toLowerCase();
      const title = String(job.title || "").toLowerCase();
      if (isFresherJob(job)) return true;
      return (
        !/(senior|sr\.?|staff|principal|lead|architect|manager|director|3\+|4\+|5\+)/i.test(title) &&
        (exp.includes("fresher") ||
          exp.includes("0 - 1") ||
          exp.includes("0-1") ||
          exp.includes("entry") ||
          title.includes("trainee") ||
          title.includes("graduate") ||
          title.includes("junior") ||
          title.includes("sde-1") ||
          title.includes("sde 1"))
      );
    },
    topSkills: ["Data Structures & Algorithms", "JavaScript", "Python", "Java", "SQL", "Git", "REST APIs"],
    relatedSlugs: ["internships", "software-engineer", "frontend-developer", "backend-developer"],
    relatedGuideSlug: "fresher-software-engineer-hiring-guide-2026",
    relatedGuideTitle: "2026 Fresher Software Engineer Roadmap",
  },
  "software-engineer": {
    slug: "software-engineer",
    shortLabel: "Software Engineer",
    title: "Software Engineer Jobs in India & Remote (Verified ATS Links)",
    heading: "Software Engineer & Developer Opportunities",
    metaDescription:
      "Apply directly for Software Engineer jobs across Bengaluru, Hyderabad, Pune, and remote teams. Verified ATS career portals with zero application fees.",
    intro:
      "Browse verified software engineering positions across India's top product firms, global capability centers, and remote engineering teams. Every listing links straight to the employer's official ATS portal (Greenhouse, Lever, Ashby, or Workday).",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      return (
        title.includes("software") ||
        title.includes("engineer") ||
        title.includes("developer") ||
        /\bsde\b/.test(title)
      );
    },
    topSkills: ["System Design", "Microservices", "REST APIs", "AWS", "Docker", "Database Optimization"],
    relatedSlugs: ["fresher", "full-stack-developer", "backend-developer", "react-developer"],
    relatedGuideSlug: "cracking-tech-interviews-dsa-system-design",
    relatedGuideTitle: "Cracking DSA & System Design Interviews",
  },
  "frontend-developer": {
    slug: "frontend-developer",
    shortLabel: "Frontend Developer",
    title: "Frontend Developer Jobs: React, TypeScript & UI Engineer Roles",
    heading: "Frontend Engineer & UI Development Opportunities",
    metaDescription:
      "Verified Frontend Developer jobs in India and Remote. React, TypeScript, Next.js, responsive UI systems, and direct company ATS application links.",
    intro:
      "Discover verified frontend engineering positions focused on modern UI architecture, TypeScript, accessibility, and Core Web Vitals optimization across product startups and enterprise tech hubs.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      return (
        title.includes("frontend") ||
        title.includes("front-end") ||
        title.includes("front end") ||
        title.includes("ui engineer") ||
        title.includes("react") ||
        skills.includes("frontend")
      );
    },
    topSkills: ["React.js", "TypeScript", "Next.js", "Tailwind CSS", "State Management", "Core Web Vitals"],
    relatedSlugs: ["react-developer", "full-stack-developer", "software-engineer", "fresher"],
    relatedGuideSlug: "react-node-fullstack-developer-career-path",
    relatedGuideTitle: "React & Node.js Full-Stack Career Path",
  },
  "react-developer": {
    slug: "react-developer",
    shortLabel: "React.js Developer",
    title: "React.js Developer Jobs in India & Remote | GetJobLink",
    heading: "React.js & Modern Frontend Developer Roles",
    metaDescription:
      "Latest React.js, Next.js, and TypeScript developer openings in India and Worldwide. Apply directly on verified company ATS portals with match scores.",
    intro:
      "Explore curated frontend and full-stack roles requesting hands-on React.js, Next.js, TypeScript, and modern client state management experience.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      const jd = String(job.jd || job.description || "").toLowerCase();
      return title.includes("react") || title.includes("frontend") || skills.includes("react") || jd.includes("react.js");
    },
    topSkills: ["React.js", "TypeScript", "Next.js", "Redux / Zustand", "Tailwind CSS", "Jest / Testing Library"],
    relatedSlugs: ["frontend-developer", "full-stack-developer", "nodejs-developer", "software-engineer"],
    relatedGuideSlug: "react-node-fullstack-developer-career-path",
    relatedGuideTitle: "React & Node.js Full-Stack Career Path",
  },
  "backend-developer": {
    slug: "backend-developer",
    shortLabel: "Backend Developer",
    title: "Backend Developer Jobs: Node.js, Java, Python & Golang",
    heading: "Backend Engineer & Distributed Systems Openings",
    metaDescription:
      "Verified backend engineer jobs in India and globally. Scalable APIs, microservices, SQL/NoSQL databases, and cloud infrastructure with direct links.",
    intro:
      "Discover backend developer roles centered on high-throughput REST/gRPC APIs, distributed systems, event streaming, and database reliability engineering.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      return (
        title.includes("backend") ||
        title.includes("back-end") ||
        title.includes("node") ||
        title.includes("java") ||
        title.includes("golang") ||
        title.includes("python") ||
        skills.includes("backend")
      );
    },
    topSkills: ["Node.js", "Java Spring Boot", "Python / Go", "PostgreSQL", "Kafka / Redis", "Docker & Kubernetes"],
    relatedSlugs: ["java-developer", "nodejs-developer", "python-developer", "devops-engineer"],
    relatedGuideSlug: "java-spring-boot-backend-roadmap",
    relatedGuideTitle: "Java & Spring Boot 3.x Backend Roadmap",
  },
  "full-stack-developer": {
    slug: "full-stack-developer",
    shortLabel: "Full-Stack Developer",
    title: "Full-Stack Developer Jobs: React, Node.js, TypeScript & Cloud",
    heading: "Full-Stack Software Engineer Openings",
    metaDescription:
      "Verified Full-Stack Developer jobs across India tech hubs and remote startups. Direct official ATS application links for React, Node.js, Python & Java stacks.",
    intro:
      "Full-stack engineers bridge responsive customer interfaces with scalable backend APIs and data stores. Browse verified product engineering roles hiring end-to-end builders.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      return (
        title.includes("full stack") ||
        title.includes("full-stack") ||
        title.includes("fullstack") ||
        (skills.includes("react") && (skills.includes("node") || skills.includes("python") || skills.includes("java")))
      );
    },
    topSkills: ["TypeScript", "React / Next.js", "Node.js", "PostgreSQL", "REST / GraphQL", "Docker"],
    relatedSlugs: ["react-developer", "nodejs-developer", "backend-developer", "software-engineer"],
    relatedGuideSlug: "react-node-fullstack-developer-career-path",
    relatedGuideTitle: "React & Node.js Full-Stack Career Path",
  },
  "nodejs-developer": {
    slug: "nodejs-developer",
    shortLabel: "Node.js Developer",
    title: "Node.js Developer Jobs: Express, NestJS & TypeScript Backend",
    heading: "Node.js & TypeScript Backend Roles",
    metaDescription:
      "Explore verified Node.js developer jobs in India and remote teams. Build TypeScript microservices, GraphQL APIs, and scalable SaaS backends via direct ATS links.",
    intro:
      "Browse active openings requiring Node.js, TypeScript, Express/NestJS, PostgreSQL, and Redis experience from high-growth startups and remote engineering teams.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      const jd = String(job.jd || job.description || "").slice(0, 600).toLowerCase();
      return title.includes("node") || skills.includes("node") || jd.includes("node.js");
    },
    topSkills: ["Node.js", "TypeScript", "Express / NestJS", "PostgreSQL", "Redis", "AWS"],
    relatedSlugs: ["full-stack-developer", "backend-developer", "react-developer", "software-engineer"],
    relatedGuideSlug: "react-node-fullstack-developer-career-path",
    relatedGuideTitle: "React & Node.js Full-Stack Career Path",
  },
  "java-developer": {
    slug: "java-developer",
    shortLabel: "Java Developer",
    title: "Java Developer Jobs: Spring Boot, Microservices & Backend Roles",
    heading: "Java & Spring Boot Software Engineer Openings",
    metaDescription:
      "Apply directly for Java Developer and Spring Boot Backend Engineer jobs across India GCCs, fintech startups, and enterprise teams.",
    intro:
      "Java and Spring Boot power high-throughput fintech, payments, and enterprise platforms across India and global tech centers. Explore verified direct openings below.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      const hasJava = /\bjava\b/i.test(title) || /\bjava\b/i.test(skills) || title.includes("j2ee") || title.includes("spring boot");
      return hasJava && !title.includes("javascript developer");
    },
    topSkills: ["Java 17/21", "Spring Boot", "Microservices", "Kafka", "PostgreSQL / Oracle", "Docker & Kubernetes"],
    relatedSlugs: ["backend-developer", "software-engineer", "experienced", "devops-engineer"],
    relatedGuideSlug: "java-spring-boot-backend-roadmap",
    relatedGuideTitle: "Enterprise Java & Spring Boot Roadmap",
  },
  "python-developer": {
    slug: "python-developer",
    shortLabel: "Python Developer",
    title: "Python Developer Jobs: Django, FastAPI & AI/Backend Roles",
    heading: "Python Developer & Software Engineer Openings",
    metaDescription:
      "Verified Python Developer jobs across India tech hubs and remote teams. Django, FastAPI, backend APIs, data pipelines, and automation roles.",
    intro:
      "Browse verified Python developer requisitions spanning FastAPI/Django backend engineering, ETL data pipelines, automation, and applied AI infrastructure.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      return title.includes("python") || skills.includes("python") || title.includes("django") || title.includes("fastapi");
    },
    topSkills: ["Python 3", "FastAPI / Django", "PostgreSQL", "Docker", "REST APIs", "Celery / Redis"],
    relatedSlugs: ["backend-developer", "data-analyst", "devops-engineer", "software-engineer"],
    relatedGuideSlug: "cracking-tech-interviews-dsa-system-design",
    relatedGuideTitle: "Cracking Tech Interviews & System Design",
  },
  "devops-engineer": {
    slug: "devops-engineer",
    shortLabel: "DevOps & SRE",
    title: "DevOps, Cloud & SRE Engineer Jobs in India & Remote",
    heading: "Cloud, DevOps & Site Reliability Engineering Roles",
    metaDescription:
      "Verified DevOps, Platform Engineer, Kubernetes, AWS, and SRE openings with direct employer ATS links and zero recruitment spam.",
    intro:
      "Explore verified Cloud Infrastructure, DevOps, Platform Engineering, and SRE positions working with Kubernetes, Terraform, CI/CD automation, and multi-cloud architectures.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const domain = String(job.domain || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      return (
        title.includes("devops") ||
        title.includes("site reliability") ||
        /\bsre\b/.test(title) ||
        title.includes("platform engineer") ||
        title.includes("cloud engineer") ||
        domain.includes("devops") ||
        (skills.includes("kubernetes") && skills.includes("terraform"))
      );
    },
    topSkills: ["AWS / GCP / Azure", "Kubernetes", "Terraform", "Docker", "GitHub Actions / CI-CD", "Prometheus & Grafana"],
    relatedSlugs: ["backend-developer", "python-developer", "experienced", "software-engineer"],
    relatedGuideSlug: "cloud-devops-sre-career-roadmap",
    relatedGuideTitle: "Cloud, DevOps & SRE Career Roadmap",
  },
  "data-analyst": {
    slug: "data-analyst",
    shortLabel: "Data Analyst",
    title: "Data Analyst Jobs: SQL, Python, BI & Analytics Roles",
    heading: "Data Analyst & Business Intelligence Opportunities",
    metaDescription:
      "Explore verified Data Analyst, Product Analytics, and BI Developer jobs in India and globally with direct employer application links.",
    intro:
      "Find verified Data Analyst positions at product startups and global capability centers. Work with SQL databases, Python analytics, dashboards, and experiment metrics.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const skills = Array.isArray(job.skills) ? job.skills.join(" ").toLowerCase() : String(job.skills || "").toLowerCase();
      return (
        title.includes("data analyst") ||
        title.includes("analytics") ||
        title.includes("bi developer") ||
        (skills.includes("sql") && title.includes("analyst"))
      );
    },
    topSkills: ["SQL", "Python", "Tableau / Power BI", "Excel", "Data Modeling", "Product Metrics"],
    relatedSlugs: ["python-developer", "fresher", "software-engineer", "internships"],
    relatedGuideSlug: "ats-resume-optimization-guide",
    relatedGuideTitle: "ATS Resume Optimization Guide",
  },
  "remote-tech": {
    slug: "remote-tech",
    shortLabel: "Remote Tech Jobs",
    title: "Remote Tech Jobs: Work from Anywhere Engineering Roles",
    heading: "100% Remote Tech & Engineering Jobs",
    metaDescription:
      "Explore verified distributed and remote software engineering jobs. Direct official ATS application links with global teams and zero recruiter spam.",
    intro:
      "Remote engineering opportunities provide geographic flexibility and global team collaboration. Every remote listing on GetJobLink routes directly to the company's official career board.",
    filterFn: (job) => isRemoteJob(job),
    topSkills: ["Async Communication", "Git / GitHub", "Docker", "Cloud (AWS/GCP)", "CI/CD", "TypeScript / Go"],
    relatedSlugs: ["software-engineer", "full-stack-developer", "react-developer", "backend-developer"],
    relatedGuideSlug: "remote-tech-jobs-global-application-strategy",
    relatedGuideTitle: "Landing Global Remote Tech Jobs",
  },
  internships: {
    slug: "internships",
    shortLabel: "Tech Internships",
    title: "Tech Internships & Software Engineering Intern Roles (2026)",
    heading: "Software Developer Internships & Trainee Openings",
    metaDescription:
      "Find paid tech internships and software engineering intern positions in India. Direct corporate ATS links, student friendly, zero intermediary fees.",
    intro:
      "Launch your engineering career with verified internships at product companies and startups. Direct applications mean your resume reaches the company hiring team cleanly.",
    filterFn: (job) => {
      const title = String(job.title || "").toLowerCase();
      const type = String(job.jobType || "").toLowerCase();
      const exp = String(job.experience || "").toLowerCase();
      return title.includes("intern") || type.includes("intern") || exp.includes("intern");
    },
    topSkills: ["Problem Solving", "C++ / Java / Python", "Web Development", "Git", "Data Structures"],
    relatedSlugs: ["fresher", "software-engineer", "frontend-developer", "python-developer"],
    relatedGuideSlug: "off-campus-placement-internship-handbook",
    relatedGuideTitle: "Off-Campus & Internship Playbook",
  },
  experienced: {
    slug: "experienced",
    shortLabel: "Senior & Lead (3+ YOE)",
    title: "Experienced Software Engineer Jobs: Senior, Staff & Lead Roles",
    heading: "Experienced Software Engineer & Senior Tech Roles",
    metaDescription:
      "Verified senior software engineering, tech lead, and staff engineer roles (3+ to 10+ years). Distributed systems, architecture, and direct ATS links.",
    intro:
      "Explore senior, staff, and tech lead engineering openings requiring 3+ years of production engineering experience across product startups and multinational tech enterprises.",
    filterFn: (job) => {
      if (isFresherJob(job)) return false;
      const exp = String(job.experience || "").toLowerCase();
      const title = String(job.title || "").toLowerCase();
      return (
        exp.includes("3") ||
        exp.includes("4") ||
        exp.includes("5") ||
        exp.includes("senior") ||
        title.includes("senior") ||
        title.includes("lead") ||
        title.includes("staff") ||
        title.includes("principal") ||
        title.includes("architect")
      );
    },
    topSkills: ["Distributed Systems", "Microservices", "System Design", "Cloud Architecture", "Tech Leadership", "PostgreSQL"],
    relatedSlugs: ["backend-developer", "devops-engineer", "java-developer", "software-engineer"],
    relatedGuideSlug: "cracking-tech-interviews-dsa-system-design",
    relatedGuideTitle: "Senior DSA & System Design Interviews",
  },
  bengaluru: {
    slug: "bengaluru",
    shortLabel: "Bengaluru Jobs",
    title: "Tech Jobs in Bengaluru (Bangalore): Startups & MNC Openings",
    heading: "Bengaluru Tech Jobs & Software Engineering Roles",
    metaDescription:
      "Find verified developer and software engineering jobs in Bengaluru. Direct company career portal links across startups, unicorns, and GCCs.",
    intro:
      "Bengaluru remains India's largest engineering ecosystem. Explore verified direct application openings across startups, fintech unicorns, and global capability centers.",
    filterFn: (job) => {
      if (!isIndiaJob(job) && isRemoteJob(job)) return false;
      const loc = String(job.location || "").toLowerCase();
      return loc.includes("bengaluru") || loc.includes("bangalore");
    },
    topSkills: ["Full Stack", "React", "Node.js", "Java", "Python", "System Design"],
    relatedSlugs: ["hyderabad", "pune", "delhi-ncr", "software-engineer"],
    relatedGuideSlug: "fresher-software-engineer-hiring-guide-2026",
    relatedGuideTitle: "Fresher & Off-Campus Roadmap",
  },
  hyderabad: {
    slug: "hyderabad",
    shortLabel: "Hyderabad Jobs",
    title: "Tech Jobs in Hyderabad: HITEC City & Software Openings",
    heading: "Hyderabad Tech Jobs & Software Engineer Opportunities",
    metaDescription:
      "Verified software engineering jobs in Hyderabad. Global Capability Centers, product firms, and tech startups across HITEC City & Gachibowli.",
    intro:
      "Hyderabad hosts major enterprise engineering hubs and fast-growing SaaS teams. Browse verified openings linking directly to employer career portals.",
    filterFn: (job) => {
      if (!isIndiaJob(job) && isRemoteJob(job)) return false;
      const loc = String(job.location || "").toLowerCase();
      return loc.includes("hyderabad") || loc.includes("secunderabad") || loc.includes("telangana");
    },
    topSkills: ["Java Spring Boot", "Cloud (AWS/Azure)", "React.js", "Microservices", "DevOps", "Python"],
    relatedSlugs: ["bengaluru", "pune", "delhi-ncr", "java-developer"],
    relatedGuideSlug: "java-spring-boot-backend-roadmap",
    relatedGuideTitle: "Enterprise Java & Spring Boot Roadmap",
  },
  pune: {
    slug: "pune",
    shortLabel: "Pune Jobs",
    title: "Tech Jobs in Pune: Hinjewadi & Software Engineer Openings",
    heading: "Pune Tech Jobs & Software Development Roles",
    metaDescription:
      "Explore verified software developer and IT jobs in Pune across Hinjewadi, Magarpatta, Baner, and Kharadi with 100% direct company links.",
    intro:
      "Pune is one of India's premier hubs for SaaS, enterprise software, automotive engineering, and fintech teams. Browse verified active roles updated regularly.",
    filterFn: (job) => {
      if (!isIndiaJob(job) && isRemoteJob(job)) return false;
      const loc = String(job.location || "").toLowerCase();
      return loc.includes("pune") || loc.includes("hinjewadi");
    },
    topSkills: ["Java", "Frontend Development", "Cloud Technologies", "QA Automation", "Python", "SQL"],
    relatedSlugs: ["bengaluru", "hyderabad", "delhi-ncr", "backend-developer"],
    relatedGuideSlug: "ats-resume-optimization-guide",
    relatedGuideTitle: "ATS Resume Optimization Guide",
  },
  "delhi-ncr": {
    slug: "delhi-ncr",
    shortLabel: "Delhi NCR Jobs",
    title: "Tech Jobs in Delhi NCR: Gurugram & Noida Software Openings",
    heading: "Delhi NCR Tech Jobs (Gurugram & Noida)",
    metaDescription:
      "Find verified software engineering and developer jobs across Gurugram, Noida, and New Delhi. Direct company application links with zero spam.",
    intro:
      "Delhi NCR is home to India's leading fintech, consumer internet, and SaaS engineering organizations across Gurugram and Noida. Apply straight to official ATS boards.",
    filterFn: (job) => {
      if (!isIndiaJob(job) && isRemoteJob(job)) return false;
      const loc = String(job.location || "").toLowerCase();
      return (
        loc.includes("delhi") ||
        loc.includes("gurugram") ||
        loc.includes("gurgaon") ||
        loc.includes("noida") ||
        loc.includes("ncr")
      );
    },
    topSkills: ["Node.js", "React", "Python", "Go", "AWS", "Product Engineering"],
    relatedSlugs: ["bengaluru", "hyderabad", "pune", "full-stack-developer"],
    relatedGuideSlug: "off-campus-placement-internship-handbook",
    relatedGuideTitle: "Off-Campus Placement Playbook",
  },
};

export const CATEGORY_EDITORIAL_INSIGHTS = {
  fresher: {
    salaryRange: "₹4.5 LPA – ₹18 LPA (Startups & Product MNCs)",
    interviewFocus: "DSA (Arrays, Hash Maps, Sliding Window, Trees), Core CS (OS/DBMS/Networks), and 1–2 deployed production projects.",
    hiringTip: "Target off-campus direct ATS openings within 48 hours of posting and reach out to hiring engineers with a live demo link instead of generic resumes.",
    faqs: [
      { q: "What makes a fresher resume pass Greenhouse or Lever screening?", a: "Use a single-column PDF without tables or skill bars, mirror core technical keywords from the JD in project bullets, and highlight deployed URLs with measurable outcomes." },
      { q: "Do freshers need System Design for entry-level roles?", a: "Deep distributed architecture isn't mandatory, but knowing REST API design, database indexing, caching basics, and clean schema modeling gives you a strong edge in product startup interviews." }
    ]
  },
  "software-engineer": {
    salaryRange: "₹8 LPA – ₹35 LPA (India) | $110k – $185k (Global Remote)",
    interviewFocus: "Algorithmic problem solving, clean modular coding (LLD), API & database design, and debugging production tradeoffs.",
    hiringTip: "Highlight end-to-end ownership: latency improvements, reliability metrics, test coverage, and architectural decisions you led in production.",
    faqs: [
      { q: "How do Software Engineer ATS filters prioritize applicants?", a: "Automated parsers score contextual skill depth—listing React or Java inside shipped project bullets with scale/latency metrics outranks bare keyword lists." },
      { q: "Are direct corporate ATS links better than Easy Apply?", a: "Yes. Direct Greenhouse, Lever, Ashby, and Workday requisitions enter the recruiter's primary pipeline with structured screening questions." }
    ]
  },
  "frontend-developer": {
    salaryRange: "₹7 LPA – ₹32 LPA (India) | $95k – $165k (Global Remote)",
    interviewFocus: "JavaScript event loop, React rendering lifecycle, TypeScript type safety, Core Web Vitals (LCP/INP/CLS), and WCAG accessibility.",
    hiringTip: "Include measurable frontend wins like bundle reduction percentages, web-vitals improvements, and automated Vitest/Playwright E2E coverage.",
    faqs: [
      { q: "What UI architecture topics come up in frontend machine coding rounds?", a: "Expect debounced typeaheads, virtualized tables, multi-step forms with validation, accessible keyboard modals, and race-condition-safe API fetching." },
      { q: "Is TypeScript mandatory for frontend roles in 2026?", a: "Nearly all mid-to-senior SaaS and product engineering teams expect TypeScript proficiency alongside React or Next.js." }
    ]
  },
  "react-developer": {
    salaryRange: "₹7 LPA – ₹30 LPA (India) | $95k – $160k (Global Remote)",
    interviewFocus: "Hooks dependency semantics, memoization tradeoffs, server vs client state caching, TypeScript generics, and responsive Tailwind CSS systems.",
    hiringTip: "Showcase real interactive state synchronization (optimistic updates, error boundaries, URL-synced filters) in your pinned GitHub work.",
    faqs: [
      { q: "How should React developers structure state in production apps?", a: "Separate URL/router state, remote server-cache state (stale-while-revalidate), and minimal local UI state instead of dumping everything into global stores." },
      { q: "Do React roles test DSA or practical UI builds?", a: "Product startups emphasize live React/JS machine coding + debugging rounds alongside medium array/tree/async coding exercises." }
    ]
  },
  "backend-developer": {
    salaryRange: "₹10 LPA – ₹40 LPA (India) | $115k – $190k (Global Remote)",
    interviewFocus: "Concurrency, PostgreSQL/MySQL query optimization & indexing, Redis caching patterns, message queues (Kafka/SQS), and fault-tolerant APIs.",
    hiringTip: "Document concrete p95 latency wins, throughput capacity, idempotency guarantees, and zero-downtime schema migrations on your CV.",
    faqs: [
      { q: "Which backend languages have highest hiring demand in India?", a: "Java (Spring Boot), Node.js/TypeScript, Python (FastAPI/Django), and Go lead across fintech, SaaS startups, and enterprise GCCs." },
      { q: "What database topics are most frequently tested?", a: "Composite B-Tree index ordering, ACID isolation levels, deadlock prevention, connection pooling, and cursor-based pagination." }
    ]
  },
  "full-stack-developer": {
    salaryRange: "₹8 LPA – ₹34 LPA (India) | $105k – $175k (Global Remote)",
    interviewFocus: "End-to-end feature ownership: TypeScript/React interfaces, REST/GraphQL APIs, SQL schema modeling, auth/security, and Docker deployment.",
    hiringTip: "Present 2–3 complete vertical-slice deliverables showing how your schema, API validation, and UI state handle real edge cases.",
    faqs: [
      { q: "What distinguishes a senior Full-Stack Engineer from a generalist?", a: "Strong database modeling, API contract ergonomics, observability, and performance profiling across both browser and server boundaries." },
      { q: "Are startups hiring more Full-Stack Engineers than specialists?", a: "Seed through Series-B startups heavily prefer full-stack product engineers who ship complete features independently." }
    ]
  },
  "nodejs-developer": {
    salaryRange: "₹7 LPA – ₹28 LPA (India) | $95k – $160k (Global Remote)",
    interviewFocus: "Node.js event loop phases, non-blocking I/O & Streams, TypeScript, NestJS/Express architecture, PostgreSQL/MongoDB, and Redis queues.",
    hiringTip: "Emphasize strict TypeScript typing, input validation (Zod/Joi), worker queues (BullMQ), and memory leak profiling.",
    faqs: [
      { q: "Should Node.js candidates learn NestJS in addition to Express?", a: "Yes—larger TypeScript SaaS teams favor structured frameworks like NestJS or Fastify alongside Express experience." },
      { q: "How do Node.js interviews test concurrency?", a: "Expect questions on Promise concurrency control, backpressure in streams, worker threads for CPU-bound work, and event-loop blocking." }
    ]
  },
  "java-developer": {
    salaryRange: "₹9 LPA – ₹38 LPA (India GCCs & Fintech)",
    interviewFocus: "Core Java concurrency (CompletableFuture, Virtual Threads, ExecutorService), JVM GC tuning, Spring Boot 3.x, Kafka, and distributed transactions.",
    hiringTip: "Fintechs and enterprise GCCs prioritize thread-safety, resilient idempotent Spring microservices, and clean SQL transaction boundaries.",
    faqs: [
      { q: "Is Java 17/21 required for Spring Boot backend interviews?", a: "Modern product teams expect Java 17 LTS or Java 21 features including Records, Sealed Classes, and Virtual Threads." },
      { q: "Which companies hire most Java engineers in India?", a: "Banking/payments GCCs in Bengaluru, Hyderabad, and Pune alongside high-scale Indian fintech and e-commerce platforms." }
    ]
  },
  "python-developer": {
    salaryRange: "₹7 LPA – ₹32 LPA (India) | $100k – $170k (Global Remote)",
    interviewFocus: "Async Python (FastAPI/asyncio), Django ORM optimization, automated pytest suites, data pipelines, Docker, and applied AI/LLM orchestration.",
    hiringTip: "Highlight type annotations, async I/O throughput wins, database query tuning, and clean automated testing coverage.",
    faqs: [
      { q: "FastAPI vs Django: which is preferred in 2026 job descriptions?", a: "FastAPI leads for microservices and AI inference APIs; Django remains strong for content/SaaS monoliths and enterprise backends." },
      { q: "Do Python roles require Docker & SQL?", a: "Yes—containerization and solid PostgreSQL optimization appear in almost every production Python job requisition." }
    ]
  },
  "devops-engineer": {
    salaryRange: "₹10 LPA – ₹42 LPA (India) | $120k – $195k (Global Remote)",
    interviewFocus: "Kubernetes internals & troubleshooting, Terraform IaC state management, CI/CD security, Linux networking, and Prometheus/OpenTelemetry.",
    hiringTip: "Quantify MTTR reductions, cloud cost savings, deployment frequency improvements, and zero-downtime migration outcomes.",
    faqs: [
      { q: "What programming skills do SRE and DevOps teams test?", a: "Hands-on scripting in Python or Go for automation, custom Kubernetes operators, and cloud SDK tooling alongside Bash." },
      { q: "Do certifications replace production project experience?", a: "AWS/CKA certifications help pass initial filters, while real Terraform/GitOps repositories with monitoring dashboards win offers." }
    ]
  },
  "data-analyst": {
    salaryRange: "₹5.5 LPA – ₹18 LPA (India) | $75k – $130k (Global Remote)",
    interviewFocus: "Complex SQL (window functions, CTEs, cohort retention), A/B experiment statistics, Python Pandas cleanup, and BI dashboard storytelling.",
    hiringTip: "Show how your metrics directly influenced product conversion, churn reduction, or operational efficiency decisions.",
    faqs: [
      { q: "How deep does SQL testing go for Data Analyst interviews?", a: "Expect multi-step CTEs, ROW_NUMBER deduplication, rolling 7-day averages, funnel conversion rates, and edge-case NULL handling." },
      { q: "Power BI or Tableau: which should freshers learn?", a: "Either translates cleanly—mastering SQL data modeling first is what hiring managers actually filter for." }
    ]
  },
  "remote-tech": {
    salaryRange: "$60k – $180k USD (Global Async Startups & Distributed Teams)",
    interviewFocus: "Written RFC clarity, autonomous feature delivery, Git hygiene, async code reviews, and strong core full-stack/backend fundamentals.",
    hiringTip: "Include concise, clear documentation links (READMEs, Loom walkthroughs, technical write-ups) showing how smoothly you collaborate asynchronously.",
    faqs: [
      { q: "Can India-based engineers apply directly to global remote roles?", a: "Yes—look for 'Worldwide', 'Global Remote', or 'EMEA/APAC overlap' requisitions hiring via Contractor/EOR arrangements like Deel or Remote.com." },
      { q: "How do remote technical interviews differ from onsite ones?", a: "Companies place greater emphasis on async take-home code quality, clear PR communication, and timezone overlap discipline." }
    ]
  },
  internships: {
    salaryRange: "₹20,000 – ₹80,000/month Stipend (Startups & MNCs)",
    interviewFocus: "DSA fundamentals (Easy/Medium LeetCode), Git workflows, clean code readability, and 1–2 working live projects.",
    hiringTip: "Apply early (3–5 months ahead of summer/winter terms) and write concise technical notes linking directly to live demos.",
    faqs: [
      { q: "Can internships convert into full-time offers (PPO)?", a: "Yes—high-performing product startup and MNC interns frequently convert into full-time SDE-1 roles before graduation." },
      { q: "Are unpaid internships worth listing?", a: "Focus on paid engineering internships, open-source fellowships (GSoC/LFX), or real deployed projects rather than unpaid clerical gigs." }
    ]
  },
  experienced: {
    salaryRange: "₹24 LPA – ₹75+ LPA (Senior, Staff & Lead Engineers)",
    interviewFocus: "Large-scale distributed systems design, operational trade-offs, cross-team technical leadership, cost/reliability architecture, and mentoring.",
    hiringTip: "Frame every role around architectural scope, multi-quarter reliability/revenue impact, and technical mentorship outcomes.",
    faqs: [
      { q: "What distinguishes Senior from Staff Engineer interviews?", a: "Senior rounds evaluate team-level system design and execution; Staff rounds assess multi-team technical strategy, ambiguity resolution, and organizational leverage." },
      { q: "How important is domain depth vs generic DSA at 5+ YOE?", a: "System design, debugging war stories, and architectural tradeoff depth weigh far more heavily at senior levels alongside clean coding fluency." }
    ]
  },
  bengaluru: {
    salaryRange: "₹8 LPA – ₹48 LPA across Startups, Unicorns & GCCs",
    interviewFocus: "High-bar product engineering rounds covering DSA, low-level/system design, and rapid production debugging.",
    hiringTip: "Track newly funded Bengaluru startups (Indiranagar/Koramangala/HSR) alongside Bellandur/ORR GCCs hiring via Greenhouse and Lever.",
    faqs: [
      { q: "Why does Bengaluru account for the largest share of direct ATS postings?", a: "India's highest concentration of funded SaaS, AI, fintech startups, and global tech R&D centers operate primary engineering hubs in Bengaluru." },
      { q: "Are hybrid roles common in Bengaluru?", a: "Most Bengaluru product companies run 2–3 days/week hybrid schedules while maintaining strong engineering autonomy." }
    ]
  },
  hyderabad: {
    salaryRange: "₹8 LPA – ₹42 LPA across HITEC City & Financial District GCCs",
    interviewFocus: "Enterprise Java/Cloud distributed systems, Python/Data platforms, security compliance, and strong CS fundamentals.",
    hiringTip: "Emphasize enterprise reliability, cloud certifications/experience, and large-scale production maintenance across distributed teams.",
    faqs: [
      { q: "Which tech stacks dominate Hyderabad hiring?", a: "Enterprise Java/Spring Boot, C#/.NET, AWS/Azure cloud infrastructure, Data Engineering, and full-stack React/TypeScript lead across HITEC City & Gachibowli." },
      { q: "Are freshers hired in Hyderabad GCCs?", a: "Yes—many multinational engineering centers run structured graduate university/off-campus cohorts directly on Workday and Greenhouse." }
    ]
  },
  pune: {
    salaryRange: "₹7 LPA – ₹36 LPA across Hinjewadi, Baner, Magarpatta & Kharadi",
    interviewFocus: "SaaS full-stack architecture, Java microservices, QA automation engineering, and automotive/embedded software systems.",
    hiringTip: "Highlight end-to-end automated testing, CI/CD quality gates, and clean modular architecture.",
    faqs: [
      { q: "What industries hire engineers in Pune?", a: "B2B SaaS, enterprise software, fintech, cybersecurity, and embedded/automotive R&D centers anchor Pune's hiring." },
      { q: "How competitive is Pune for mid-level developers?", a: "Pune offers balanced compensation-to-cost-of-living ratios with steady year-round hiring for 2–8 YOE builders." }
    ]
  },
  "delhi-ncr": {
    salaryRange: "₹7.5 LPA – ₹42 LPA across Gurugram, Noida & New Delhi",
    interviewFocus: "Consumer-scale backend reliability, React/Mobile UI polish, fintech compliance systems, and machine coding.",
    hiringTip: "Target Gurugram consumer/fintech hubs and Noida enterprise/AI teams directly through official careers portals.",
    faqs: [
      { q: "What differentiates Gurugram vs Noida tech hiring?", a: "Gurugram hosts major consumer internet, logistics, and fintech product firms, while Noida anchors SaaS, enterprise software, and engineering consultancies." },
      { q: "Do NCR companies hire remotely or hybrid?", a: "Most Gurugram and Noida engineering hubs follow 3-day hybrid schedules with flexible team norms." }
    ]
  }
};

export function getCategoryEditorialInsights(slug) {
  return (
    CATEGORY_EDITORIAL_INSIGHTS[slug] ||
    CATEGORY_EDITORIAL_INSIGHTS["software-engineer"]
  );
}

export function resolveSeoCategory(slug, indiaScoped = false) {
  if (!slug) return null;
  const raw = String(slug).toLowerCase().trim();
  const resolvedSlug = SEO_CATEGORY_ALIASES[raw] || raw;
  const config = SEO_CATEGORIES[resolvedSlug];
  if (!config) return null;

  const isAlias = resolvedSlug !== raw;
  const isCityHub = ["bengaluru", "hyderabad", "pune", "delhi-ncr"].includes(resolvedSlug);

  // City hubs and remote-tech always canonicalize to `/jobs/<slug>` to avoid duplicate India subpaths
  const effectiveIndiaScope = indiaScoped && !isCityHub && resolvedSlug !== "remote-tech";
  const canonicalPath = effectiveIndiaScope ? `/jobs/india/${resolvedSlug}` : `/jobs/${resolvedSlug}`;

  return {
    ...config,
    requestedSlug: raw,
    resolvedSlug,
    isAlias,
    indiaScoped: effectiveIndiaScope,
    canonicalPath,
  };
}
