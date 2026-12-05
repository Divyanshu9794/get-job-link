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
