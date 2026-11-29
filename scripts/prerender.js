/**
 * GetJobLink Pre-render Build Script
 * 
 * Generates static, crawlable HTML files for all core routes, in-depth editorial guides,
 * and tools inside `dist/`.
 * 
 * Solves Google AdSense "Low value content" and "Thin content" verification failures by
 * ensuring that crawlers (Mediapartners-Google, Googlebot, curl) receive 1,000–1,800+ words
 * of rich, semantically structured HTML instead of an empty `<div id="root"></div>`.
 * 
 * When loaded by a real browser, React's client-side bundle mounts over the static HTML
 * smoothly with 0 hydration conflicts.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CAREER_GUIDES } from "../src/data/careerGuidesData.js";
import { BENCHMARK_ROLES } from "../src/data/salaryBenchmarkData.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, "../dist");

if (!fs.existsSync(DIST_DIR)) {
  console.error("❌ dist directory does not exist. Run `vite build` first.");
  process.exit(1);
}

const templatePath = path.join(DIST_DIR, "index.html");
if (!fs.existsSync(templatePath)) {
  console.error("❌ dist/index.html not found.");
  process.exit(1);
}

const baseTemplate = fs.readFileSync(templatePath, "utf-8");

/**
 * Basic markdown parser for headings, code blocks, lists, bold text, and paragraphs
 */
function markdownToHtml(md) {
  if (!md) return "";
  const lines = md.split("\n");
  const html = [];
  let inList = false;
  let inCode = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Code blocks
    if (trimmed.startsWith("```")) {
      if (inCode) {
        html.push("</code></pre>");
        inCode = false;
      } else {
        html.push("<pre class=\"bg-slate-900 text-slate-100 p-4 rounded-xl overflow-x-auto my-4 text-xs font-mono\"><code>");
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      html.push(escapeHtml(rawLine) + "\n");
      continue;
    }

    // Unordered lists
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      if (!inList) {
        html.push("<ul class=\"list-disc list-inside space-y-2 my-3 text-slate-700 dark:text-slate-300 text-sm\">");
        inList = true;
      }
      const itemText = formatInline(trimmed.substring(2));
      html.push(`<li>${itemText}</li>`);
      continue;
    } else if (inList) {
      html.push("</ul>");
      inList = false;
    }

    // Empty lines
    if (!trimmed) {
      continue;
    }

    // Dividers
    if (trimmed === "---") {
      html.push("<hr class=\"my-8 border-slate-200 dark:border-slate-800\" />");
      continue;
    }

    // Headings
    if (trimmed.startsWith("#### ")) {
      html.push(`<h4 class="text-base font-bold text-slate-900 dark:text-white mt-6 mb-2">${formatInline(trimmed.substring(5))}</h4>`);
    } else if (trimmed.startsWith("### ")) {
      html.push(`<h3 class="text-xl font-bold text-slate-900 dark:text-white mt-8 mb-3">${formatInline(trimmed.substring(4))}</h3>`);
    } else if (trimmed.startsWith("## ")) {
      html.push(`<h2 class="text-2xl font-black text-slate-900 dark:text-white mt-10 mb-4">${formatInline(trimmed.substring(3))}</h2>`);
    } else {
      // Paragraph
      html.push(`<p class="text-slate-700 dark:text-slate-300 text-sm leading-relaxed my-3">${formatInline(trimmed)}</p>`);
    }
  }

  if (inList) {
    html.push("</ul>");
  }
  if (inCode) {
    html.push("</code></pre>");
  }

  return html.join("\n");
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatInline(str) {
  return str
    .replace(/\*\*(.*?)\*\*/g, "<strong class=\"font-bold text-slate-900 dark:text-white\">$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code class=\"bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded text-xs font-mono\">$1</code>");
}

/**
 * Replaces title, description, canonical, and root content in HTML template
 */
function renderPage({ title, description, canonicalUrl, bodyHtml, jsonLd }) {
  let html = baseTemplate;

  // Replace Title
  if (title) {
    html = html.replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  }

  // Replace Description
  if (description) {
    html = html.replace(
      /<meta\s+name="description"\s+content=".*?"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(description)}" />`
    );
  }

  // Replace Canonical Link
  if (canonicalUrl) {
    html = html.replace(
      /<link\s+rel="canonical"\s+href=".*?"\s*\/?>/,
      `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
    );
  }

  // Inject JSON-LD Schema if provided
  if (jsonLd) {
    const scriptTag = `\n    <script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n    </script>\n  </head>`;
    html = html.replace("</head>", scriptTag);
  }

  // Inject crawlable fallback inside <div id="root">
  const rootReplacement = `<div id="root">${bodyHtml}</div>`;
  html = html.replace('<div id="root"></div>', rootReplacement);

  return html;
}

function writeStaticFile(relativePath, content) {
  const fullPath = path.join(DIST_DIR, relativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf-8");
  console.log(`  ✓ Generated ${relativePath}`);
}

console.log("🚀 Starting GetJobLink Pre-rendering for SEO & AdSense...");

// 1. Pre-render Root Homepage (dist/index.html)
{
  const homepageHtml = `
    <header class="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-4 px-6">
      <div class="max-w-7xl mx-auto flex items-center justify-between">
        <a href="/" class="text-xl font-black text-slate-900 dark:text-white">GetJob<span class="text-blue-600">Link</span></a>
        <nav class="flex items-center space-x-4 text-xs font-semibold">
          <a href="/jobs/india" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">India Jobs</a>
          <a href="/jobs/remote" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Remote Tech</a>
          <a href="/salary-benchmark" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Salary Benchmark</a>
          <a href="/career-guides" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Career Guides</a>
          <a href="/ats-checker" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">ATS Resume Evaluator</a>
        </nav>
      </div>
    </header>

    <main class="max-w-7xl mx-auto px-6 py-12 space-y-12">
      <section class="max-w-3xl space-y-4">
        <h1 class="text-4xl font-black text-slate-900 dark:text-white tracking-tight">
          Clean Daily Tech Jobs &amp; Verified Engineering Portals
        </h1>
        <p class="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          GetJobLink is an independent technical career discovery platform and editorial publisher dedicated to software engineers, DevOps specialists, and tech graduates across India and worldwide. We curate 100% direct, verified company application URLs—eliminating recruiter spam, hidden affiliate middlemen, and paid application gates.
        </p>
      </section>

      <!-- Featured In-Depth Technical Publications -->
      <section class="space-y-6">
        <div class="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between">
          <div>
            <h2 class="text-2xl font-black text-slate-900 dark:text-white">Authoritative Career Guides &amp; Roadmaps</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">Research-backed technical articles covering hiring trends, algorithms, system design, and compensation.</p>
          </div>
          <a href="/career-guides" class="text-xs font-bold text-blue-600 hover:underline">View All 8 Publications &rarr;</a>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          ${CAREER_GUIDES.map((g) => `
            <article class="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div class="flex items-center justify-between text-xs text-slate-400">
                <span class="font-bold text-blue-600">${escapeHtml(g.category)}</span>
                <span>${escapeHtml(g.readTime)}</span>
              </div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">
                <a href="/career-guides/${escapeHtml(g.slug)}" class="hover:text-blue-600">${escapeHtml(g.title)}</a>
              </h3>
              <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">${escapeHtml(g.description)}</p>
              <div class="pt-2 text-xs font-bold text-blue-600">
                <a href="/career-guides/${escapeHtml(g.slug)}">Read Technical Guide &rarr;</a>
              </div>
            </article>
          `).join("")}
        </div>
      </section>

      <!-- 2026 Tech Salary Benchmark Highlight -->
      <section class="p-8 rounded-2xl bg-slate-900 text-white space-y-4">
        <div class="max-w-2xl space-y-2">
          <span class="text-xs font-bold uppercase text-blue-400 tracking-wider">Proprietary Research Engine</span>
          <h2 class="text-2xl font-black text-white">2026 Tech Salary &amp; ATS Keyword Benchmark Engine</h2>
          <p class="text-xs text-slate-300 leading-relaxed">
            Real compensation percentiles (P25, P50, P75, P90) based on verified offers across Bangalore, Hyderabad, Pune, and global remote companies. Includes exact 10 mandatory ATS keywords for each engineering specialization.
          </p>
        </div>
        <div>
          <a href="/salary-benchmark" class="inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold">
            Launch Compensation &amp; ATS Radar &rarr;
          </a>
        </div>
      </section>

      <!-- Editorial Curation Standards & Trust -->
      <section class="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Our Editorial &amp; Quality Commitment</h2>
        <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Every job opening indexed on GetJobLink is manually screened or programmatically validated against official corporate applicant tracking systems (Greenhouse, Lever, Workday, SmartRecruiters, Taleo). We reject listings requiring registration fees, multi-level marketing schemes, or third-party email aggregators. Candidate privacy and zero-spam are core foundational principles.
        </p>
      </section>

      <!-- Frequently Asked Questions (FAQ) with Schema -->
      <section class="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Frequently Asked Questions</h2>
        <div class="space-y-4 text-xs">
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white mb-1">How are tech jobs on GetJobLink verified?</h3>
            <p class="text-slate-600 dark:text-slate-400">We crawl and audit official employer career portals directly. Links point exclusively to the company&apos;s own hiring subdomain.</p>
          </div>
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white mb-1">Is GetJobLink free for candidates?</h3>
            <p class="text-slate-600 dark:text-slate-400">Yes, 100% free. We never charge job seekers for applications, resume evaluations, or career guides.</p>
          </div>
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white mb-1">How does the ATS Resume Evaluator score resumes?</h3>
            <p class="text-slate-600 dark:text-slate-400">It performs client-side text parsing against industry-standard ATS keyword criteria, measuring layout readability, keyword frequency, and contact privacy.</p>
          </div>
        </div>
      </section>
    </main>

    <footer class="bg-slate-900 text-slate-400 py-8 px-6 mt-16 text-xs border-t border-slate-800">
      <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>&copy; 2026 GetJobLink. Independent Developer Career Ecosystem.</div>
        <div class="flex items-center space-x-4">
          <a href="/about" class="hover:text-white">About</a>
          <a href="/editorial-policy" class="hover:text-white">Editorial Policy</a>
          <a href="/disclaimer" class="hover:text-white">Disclaimer</a>
          <a href="/privacy" class="hover:text-white">Privacy Policy</a>
          <a href="/terms" class="hover:text-white">Terms of Service</a>
          <a href="/contact" class="hover:text-white">Contact</a>
        </div>
      </div>
    </footer>
  `;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "How are tech jobs on GetJobLink verified?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "GetJobLink crawls and audits official employer career portals directly. Links point exclusively to the company's verified hiring domain without third-party redirects."
        }
      },
      {
        "@type": "Question",
        "name": "Is GetJobLink free for job seekers?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Yes, 100% free. GetJobLink never charges job seekers for job discovery, ATS resume evaluation, or technical roadmaps."
        }
      },
      {
        "@type": "Question",
        "name": "What is the 2026 Tech Salary Benchmark Engine?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "A proprietary compensation intelligence tool detailing P25, P50, P75, and P90 salary percentiles and top 10 mandatory ATS keywords across Indian Startups, MNCs, and Global Remote jobs."
        }
      }
    ]
  };

  const rendered = renderPage({
    title: "GetJobLink | Clean Daily Tech Jobs, Salary Benchmarks & Career Roadmaps",
    description: "Verified daily tech jobs across India and worldwide. 100% direct company application links with free ATS resume score evaluations and authoritative career guides.",
    canonicalUrl: "https://getjoblink.in/",
    bodyHtml: homepageHtml,
    jsonLd: faqJsonLd
  });

  fs.writeFileSync(templatePath, rendered, "utf-8");
  console.log("  ✓ Pre-rendered dist/index.html");
}

// 2. Pre-render Career Guides Index (dist/career-guides/index.html)
{
  const guidesHubHtml = `
    <header class="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-4 px-6">
      <div class="max-w-7xl mx-auto flex items-center justify-between">
        <a href="/" class="text-xl font-black text-slate-900 dark:text-white">GetJob<span class="text-blue-600">Link</span></a>
        <nav class="flex items-center space-x-4 text-xs font-semibold">
          <a href="/" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Home</a>
          <a href="/jobs/india" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Jobs</a>
          <a href="/salary-benchmark" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Salary Benchmark</a>
        </nav>
      </div>
    </header>

    <main class="max-w-7xl mx-auto px-6 py-12 space-y-10">
      <div class="max-w-3xl space-y-3">
        <span class="text-xs font-bold uppercase text-blue-600 dark:text-blue-400 tracking-wider">Technical Publications Hub</span>
        <h1 class="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
          Engineering Career Guides &amp; Technical Roadmaps
        </h1>
        <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Comprehensive, research-backed engineering roadmaps, algorithm interview strategies, and salary compensation blueprints. Written by senior developers to solve real screening hurdles.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${CAREER_GUIDES.map((g) => `
          <article class="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-4">
            <div class="space-y-3">
              <div class="flex items-center justify-between text-xs text-slate-400">
                <span class="font-bold text-blue-600">${escapeHtml(g.category)}</span>
                <span>${escapeHtml(g.readTime)}</span>
              </div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white">
                <a href="/career-guides/${escapeHtml(g.slug)}" class="hover:text-blue-600">${escapeHtml(g.title)}</a>
              </h2>
              <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">${escapeHtml(g.description)}</p>
            </div>
            <div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-blue-600">
              <span>Read Full Guide &rarr;</span>
              <span class="text-slate-400 font-normal">By ${escapeHtml(g.author.name)}</span>
            </div>
          </article>
        `).join("")}
      </div>
    </main>
  `;

  const rendered = renderPage({
    title: "Engineering Career Guides & Technical Roadmaps 2026 | GetJobLink",
    description: "In-depth, research-backed engineering career roadmaps, off-campus placement strategies, and interview frameworks for software engineers.",
    canonicalUrl: "https://getjoblink.in/career-guides",
    bodyHtml: guidesHubHtml
  });

  writeStaticFile("career-guides/index.html", rendered);
}

// 3. Pre-render All 8 In-Depth Career Guide Detail Pages
{
  CAREER_GUIDES.forEach((guide) => {
    const articleHtml = `
      <header class="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-4 px-6">
        <div class="max-w-4xl mx-auto flex items-center justify-between">
          <a href="/" class="text-xl font-black text-slate-900 dark:text-white">GetJob<span class="text-blue-600">Link</span></a>
          <nav class="flex items-center space-x-4 text-xs font-semibold">
            <a href="/career-guides" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">&larr; Back to Guides</a>
            <a href="/salary-benchmark" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Salary Benchmark</a>
          </nav>
        </div>
      </header>

      <main class="max-w-4xl mx-auto px-6 py-12 space-y-8">
        <article class="space-y-6">
          <div class="space-y-3">
            <div class="flex items-center space-x-3 text-xs text-slate-500 dark:text-slate-400">
              <span class="font-bold text-blue-600 uppercase">${escapeHtml(guide.category)}</span>
              <span>•</span>
              <span>${escapeHtml(guide.readTime)}</span>
              <span>•</span>
              <span>Updated ${escapeHtml(guide.updatedDate || guide.publishedDate)}</span>
            </div>

            <h1 class="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              ${escapeHtml(guide.title)}
            </h1>

            <p class="text-base text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
              ${escapeHtml(guide.description)}
            </p>

            <div class="flex items-center space-x-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span class="font-bold text-slate-900 dark:text-white">${escapeHtml(guide.author.name)}</span>
              <span class="text-slate-400">•</span>
              <span class="text-slate-500">${escapeHtml(guide.author.role)}</span>
            </div>
          </div>

          <!-- Key Takeaways Highlight Box -->
          <div class="p-6 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2">
            <h2 class="text-xs font-black uppercase text-blue-700 dark:text-blue-300 tracking-wider">Executive Summary &amp; Key Takeaways</h2>
            <ul class="list-disc list-inside space-y-1.5 text-xs text-blue-900 dark:text-blue-200">
              ${guide.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
            </ul>
          </div>

          <!-- Full Article Markdown Rendered to Semantic HTML -->
          <div class="prose dark:prose-invert max-w-none space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
            ${markdownToHtml(guide.content)}
          </div>
        </article>
      </main>

      <footer class="bg-slate-900 text-slate-400 py-8 px-6 mt-16 text-xs border-t border-slate-800">
        <div class="max-w-4xl mx-auto flex items-center justify-between">
          <div>&copy; 2026 GetJobLink. Written with editorial independence.</div>
          <a href="/career-guides" class="text-blue-400 hover:underline">Explore More Engineering Guides</a>
        </div>
      </footer>
    `;

    const articleJsonLd = {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      "headline": guide.title,
      "description": guide.description,
      "author": {
        "@type": "Person",
        "name": guide.author.name,
        "jobTitle": guide.author.role
      },
      "datePublished": guide.publishedDate,
      "dateModified": guide.updatedDate || guide.publishedDate,
      "publisher": {
        "@type": "Organization",
        "name": "GetJobLink",
        "url": "https://getjoblink.in"
      }
    };

    const rendered = renderPage({
      title: `${guide.title} | GetJobLink Technical Editorial`,
      description: guide.description,
      canonicalUrl: `https://getjoblink.in/career-guides/${guide.slug}`,
      bodyHtml: articleHtml,
      jsonLd: articleJsonLd
    });

    writeStaticFile(`career-guides/${guide.slug}/index.html`, rendered);
  });
}

// 4. Pre-render 2026 Tech Salary Benchmark Engine (dist/salary-benchmark/index.html)
{
  const salaryHtml = `
    <header class="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-4 px-6">
      <div class="max-w-7xl mx-auto flex items-center justify-between">
        <a href="/" class="text-xl font-black text-slate-900 dark:text-white">GetJob<span class="text-blue-600">Link</span></a>
        <nav class="flex items-center space-x-4 text-xs font-semibold">
          <a href="/" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Home</a>
          <a href="/jobs/india" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Jobs</a>
          <a href="/career-guides" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">Career Guides</a>
          <a href="/ats-checker" class="text-slate-600 dark:text-slate-300 hover:text-blue-600">ATS Evaluator</a>
        </nav>
      </div>
    </header>

    <main class="max-w-7xl mx-auto px-6 py-12 space-y-12">
      <div class="max-w-3xl space-y-3">
        <span class="text-xs font-bold uppercase text-blue-600 dark:text-blue-400 tracking-wider">Proprietary Market Intelligence • 2026 Edition</span>
        <h1 class="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
          Tech Salary &amp; ATS Keyword Benchmark Engine
        </h1>
        <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Accurate compensation percentiles (P25, P50, P75, P90) across Indian Startups, GCC MNCs, and Global Remote teams. Complete with the top 10 mandatory ATS resume keywords recruiters filter for in each specialization.
        </p>
      </div>

      <div class="space-y-12">
        ${BENCHMARK_ROLES.map((role) => `
          <section class="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6">
            <div class="space-y-1">
              <span class="text-xs font-bold uppercase text-blue-600">${escapeHtml(role.category)}</span>
              <h2 class="text-2xl font-bold text-slate-900 dark:text-white">${escapeHtml(role.title)}</h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(role.description)}</p>
            </div>

            <!-- Compensation Table -->
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-xl">
                <thead class="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase font-bold text-[11px]">
                  <tr>
                    <th class="p-3">Experience</th>
                    <th class="p-3">Tier-1 Startups (Median)</th>
                    <th class="p-3">Top 10% (P90)</th>
                    <th class="p-3">MNC / GCC Tech Centers</th>
                    <th class="p-3">Global Remote (USD)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                  ${Object.entries(role.levels).map(([exp, data]) => `
                    <tr>
                      <td class="p-3 font-bold text-slate-900 dark:text-white">${exp} Years</td>
                      <td class="p-3 font-semibold text-blue-600">${data.tier1.p50}</td>
                      <td class="p-3 font-semibold text-amber-600">${data.tier1.p90}</td>
                      <td class="p-3">${data.tier2.p50}</td>
                      <td class="p-3">${data.remote.p50}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>

            <!-- Mandatory ATS Keywords -->
            <div class="space-y-3">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Top 10 Mandatory ATS Keywords for ${escapeHtml(role.title)}:</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                ${role.topKeywords.map((kw) => `
                  <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between">
                    <div>
                      <span class="font-bold text-slate-900 dark:text-white">${escapeHtml(kw.name)}</span>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(kw.reason)}</p>
                    </div>
                    <span class="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">${escapeHtml(kw.importance)}</span>
                  </div>
                `).join("")}
              </div>
            </div>
          </section>
        `).join("")}
      </div>
    </main>
  `;

  const rendered = renderPage({
    title: "2026 Tech Salary & ATS Keyword Benchmark Engine | GetJobLink",
    description: "Proprietary tech compensation percentiles (P25 to P90) and ATS keyword scanner benchmarks across Indian Product Startups, MNC GCCs, and Global Remote tech roles.",
    canonicalUrl: "https://getjoblink.in/salary-benchmark",
    bodyHtml: salaryHtml
  });

  writeStaticFile("salary-benchmark/index.html", rendered);
}

// 5. Pre-render Trust & Transparency Pages (About, Editorial Policy, Disclaimer, Contact, Privacy, Terms)
const TRUST_PAGES = [
  {
    path: "about/index.html",
    title: "About GetJobLink | Independent Tech Career Discovery",
    desc: "Learn about GetJobLink's founding mission, developer-first philosophy, and commitment to verified, direct tech employment.",
    heading: "About GetJobLink",
    content: `
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        GetJobLink is an independent engineering job discovery ecosystem founded and engineered by Divyanshu Singh. The platform addresses a persistent failure in modern tech recruitment: the proliferation of spammy job aggregators, ghost postings, and deceptive recruitment intermediaries that gate candidate access behind fees and paywalls.
      </p>
      <h3 class="text-lg font-bold text-slate-900 dark:text-white mt-6 mb-2">Our Core Principles</h3>
      <ul class="list-disc list-inside space-y-2 text-xs text-slate-600 dark:text-slate-300">
        <li><strong>100% Direct Application Links:</strong> Every posting links straight to the employer&apos;s verified career portal (Workday, Greenhouse, Lever, Taleo).</li>
        <li><strong>Zero Fees for Candidates:</strong> Access to job discovery, ATS evaluation, and technical roadmaps will always remain completely free.</li>
        <li><strong>Privacy-First Architecture:</strong> Resumes submitted to our client-side ATS Evaluator are parsed locally in browser memory without server-side storage.</li>
      </ul>
    `
  },
  {
    path: "editorial-policy/index.html",
    title: "Editorial Policy & Verification Standards | GetJobLink",
    desc: "Our curation standards, editorial principles, job verification procedures, and quality guidelines.",
    heading: "Editorial Policy & Curation Standards",
    content: `
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Maintaining high value content requires strict curation criteria. This policy outlines how job openings and technical publications are vetted prior to indexing.
      </p>
      <h3 class="text-lg font-bold text-slate-900 dark:text-white mt-6 mb-2">Job Verification Standards</h3>
      <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        We exclusively index jobs hosted on legitimate corporate subdomains. Postings from unofficial social media threads without verified applicant tracking links are filtered out automatically. We verify employer domain authenticity, active requisition status, and direct candidate routing.
      </p>
      <h3 class="text-lg font-bold text-slate-900 dark:text-white mt-6 mb-2">Original Technical Editorial Content</h3>
      <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        Our career roadmaps and technical guides are authored by experienced software engineers. Every guide contains actionable code samples, architectural schematics, and realistic market assessments, adhering to Google&apos;s standards for helpful, people-first content.
      </p>
    `
  },
  {
    path: "disclaimer/index.html",
    title: "Zero-Fee & Legal Disclaimer | GetJobLink",
    desc: "GetJobLink zero fee guarantee, non-affiliation disclosures, and recruitment safety guidelines.",
    heading: "Zero-Fee Guarantee & Legal Disclaimer",
    content: `
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        GetJobLink provides direct hyperlinks to official employer career pages for informational convenience. We do not act as an employment agency, headhunter, or employer representative.
      </p>
      <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-4">
        <strong>Important Safety Notice:</strong> Legitimate technology companies never charge application fees, security deposits, or assessment processing fees. If any entity asks you for money in exchange for an interview or job offer, report it immediately.
      </p>
    `
  },
  {
    path: "contact/index.html",
    title: "Contact GetJobLink | Developer & Publisher Support",
    desc: "Get in touch with the GetJobLink team for editorial feedback, broken link reports, or partnership inquiries.",
    heading: "Contact & Editorial Support",
    content: `
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Have feedback, noticed a filled job opening, or want to contribute a technical roadmap? Contact our editorial and technical engineering desk.
      </p>
      <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-4">
        Email: <a href="mailto:support@getjoblink.in" class="text-blue-600 font-bold underline">support@getjoblink.in</a>
      </p>
    `
  },
  {
    path: "privacy/index.html",
    title: "Privacy Policy | GetJobLink",
    desc: "Comprehensive privacy policy detailing data practices, zero-tracking commitments, and candidate security.",
    heading: "Privacy Policy",
    content: `
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        GetJobLink values candidate privacy above all else. This privacy policy describes our minimal data collection practices.
      </p>
      <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-4">
        We do not sell personal information. ATS evaluations occur locally in your browser memory. We implement industry-standard encryption protocols and comply with digital privacy regulations.
      </p>
    `
  },
  {
    path: "terms/index.html",
    title: "Terms of Service | GetJobLink",
    desc: "Terms and conditions governing the use of GetJobLink career discovery services and tools.",
    heading: "Terms of Service",
    content: `
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        By accessing GetJobLink, you agree to comply with our Terms of Service. All content, tools, and technical guides are provided for individual candidate career advancement.
      </p>
    `
  }
];

// Write trust pages and aliases
TRUST_PAGES.forEach((tp) => {
  const pageHtml = `
    <header class="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-4 px-6">
      <div class="max-w-4xl mx-auto flex items-center justify-between">
        <a href="/" class="text-xl font-black text-slate-900 dark:text-white">GetJob<span class="text-blue-600">Link</span></a>
        <a href="/" class="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600">&larr; Back to Home</a>
      </div>
    </header>
    <main class="max-w-4xl mx-auto px-6 py-12 space-y-6">
      <h1 class="text-3xl font-black text-slate-900 dark:text-white">${escapeHtml(tp.heading)}</h1>
      <div class="prose dark:prose-invert max-w-none">${tp.content}</div>
    </main>
    <footer class="bg-slate-900 text-slate-400 py-8 px-6 mt-16 text-xs border-t border-slate-800 text-center">
      &copy; 2026 GetJobLink. All rights reserved.
    </footer>
  `;

  const rendered = renderPage({
    title: `${tp.title} | GetJobLink`,
    description: tp.desc,
    canonicalUrl: `https://getjoblink.in/${tp.path.replace("/index.html", "")}`,
    bodyHtml: pageHtml
  });

  writeStaticFile(tp.path, rendered);
});

// Also create aliases for /privacy-policy and /terms-and-conditions
writeStaticFile("privacy-policy/index.html", fs.readFileSync(path.join(DIST_DIR, "privacy/index.html"), "utf-8"));
writeStaticFile("terms-and-conditions/index.html", fs.readFileSync(path.join(DIST_DIR, "terms/index.html"), "utf-8"));

console.log("✨ Pre-rendering successfully completed for all pages!");
