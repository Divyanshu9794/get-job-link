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
import { SEO_CATEGORIES } from "../src/data/seoCategories.js";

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
  let tableBuffer = [];

  const flushTable = () => {
    if (tableBuffer.length === 0) return;
    const parsed = tableBuffer.map((r) => {
      const trimmed = r.trim().replace(/^\|/, "").replace(/\|$/, "");
      return trimmed.split("|").map((cell) => cell.trim());
    });
    tableBuffer = [];
    if (parsed.length === 0) return;

    const header = parsed[0];
    let bodyRows = parsed.slice(1);
    if (bodyRows.length > 0 && bodyRows[0].every((cell) => /^:?-+:?$/.test(cell.replace(/\s+/g, "")))) {
      bodyRows = bodyRows.slice(1);
    }

    html.push('<div class="overflow-x-auto my-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">');
    html.push('<table class="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm text-left">');
    html.push('<thead class="bg-slate-50 dark:bg-slate-800/80 font-bold text-slate-900 dark:text-white"><tr>');
    header.forEach((col) => {
      html.push(`<th class="px-4 py-3.5 tracking-tight border-b border-slate-200 dark:border-slate-800">${formatInline(col)}</th>`);
    });
    html.push('</tr></thead>');
    html.push('<tbody class="divide-y divide-slate-100 dark:divide-slate-800/60">');
    bodyRows.forEach((row, rIdx) => {
      const bg = rIdx % 2 === 0 ? "bg-white/40 dark:bg-slate-900/30" : "bg-slate-50/40 dark:bg-slate-800/20";
      html.push(`<tr class="${bg}">`);
      row.forEach((cell) => {
        html.push(`<td class="px-4 py-3 text-slate-700 dark:text-slate-300 leading-normal align-top">${formatInline(cell)}</td>`);
      });
      html.push('</tr>');
    });
    html.push('</tbody></table></div>');
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Code blocks
    if (trimmed.startsWith("```")) {
      flushTable();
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

    // Table rows
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
      tableBuffer.push(trimmed);
      continue;
    } else if (tableBuffer.length > 0) {
      flushTable();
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

  flushTable();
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

  // Replace Title & Social Titles
  if (title) {
    html = html.replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
    html = html.replace(
      /<meta\s+property="og:title"\s+content=".*?"\s*\/?>/,
      `<meta property="og:title" content="${escapeHtml(title)}" />`
    );
    html = html.replace(
      /<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/,
      `<meta name="twitter:title" content="${escapeHtml(title)}" />`
    );
  }

  // Replace Description & Social Descriptions
  if (description) {
    html = html.replace(
      /<meta\s+name="description"\s+content=".*?"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(description)}" />`
    );
    html = html.replace(
      /<meta\s+property="og:description"\s+content=".*?"\s*\/?>/,
      `<meta property="og:description" content="${escapeHtml(description)}" />`
    );
    html = html.replace(
      /<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/,
      `<meta name="twitter:description" content="${escapeHtml(description)}" />`
    );
  }

  // Replace Canonical & Social URL
  if (canonicalUrl) {
    html = html.replace(
      /<link\s+rel="canonical"\s+href=".*?"\s*\/?>/,
      `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
    );
    html = html.replace(
      /<meta\s+property="og:url"\s+content=".*?"\s*\/?>/,
      `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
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
    title: "Verified Daily Tech Jobs in India & Remote | GetJobLink",
    description: "Find verified daily tech jobs in India, remote, and worldwide. Apply via 100% direct company ATS links, plus free ATS resume checks and roadmaps.",
    canonicalUrl: "https://getjoblink.in/",
    bodyHtml: homepageHtml,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        faqJsonLd,
        {
          "@type": "WebSite",
          "@id": "https://getjoblink.in/#website",
          url: "https://getjoblink.in",
          name: "GetJobLink",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://getjoblink.in/jobs/india?q={search_term_string}",
            "query-input": "required name=search_term_string"
          }
        },
        {
          "@type": "Organization",
          "@id": "https://getjoblink.in/#organization",
          name: "GetJobLink",
          url: "https://getjoblink.in",
          logo: "https://getjoblink.in/logo.jpeg"
        }
      ]
    }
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
    title: "About GetJobLink | Independent Tech Career Discovery & Engineering Publications",
    desc: "Learn about GetJobLink's founding mission, developer-first philosophy, verified ATS architecture, and our commitment to transparent tech employment.",
    heading: "About GetJobLink: Engineering-First Career Discovery",
    content: `
      <div class="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          <strong>GetJobLink</strong> (https://getjoblink.in) is an independent engineering career intelligence platform founded and engineered by <strong>Divyanshu Singh</strong>. The project was initiated to solve a systemic failure in the contemporary technical employment ecosystem: the overwhelming proliferation of spammy programmatic job scrapers, ghost job listings, and deceptive intermediaries that gate candidate access behind hidden paywalls and placement fees.
        </p>
        
        <p>
          Unlike legacy aggregators that monetize candidate contact information or reroute applicants through multi-step affiliate funnels, GetJobLink is built with a singular product ethos: <em>connecting genuine software engineers directly to official employer career requisitions with zero middlemen and zero friction</em>.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">Our Core Architectural Principles</h2>
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
            <h3 class="font-bold text-blue-600 dark:text-blue-400 text-sm">1. 100% Direct Application Routing</h3>
            <p class="text-xs text-slate-600 dark:text-slate-400">
              Every job opening cataloged on GetJobLink points directly to the employer's verified corporate Applicant Tracking System (ATS)—specifically Greenhouse, Lever, Workday, SmartRecruiters, or official corporate subdomains. We never host shadow applications.
            </p>
          </div>
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
            <h3 class="font-bold text-blue-600 dark:text-blue-400 text-sm">2. Absolute Zero Candidate Fees</h3>
            <p class="text-xs text-slate-600 dark:text-slate-400">
              Access to job discovery, the 2026 Salary Benchmark Engine, the client-side ATS Resume Evaluator, and our in-depth technical editorial publications will permanently remain 100% free for all engineers worldwide.
            </p>
          </div>
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
            <h3 class="font-bold text-blue-600 dark:text-blue-400 text-sm">3. Client-Side Privacy Architecture</h3>
            <p class="text-xs text-slate-600 dark:text-slate-400">
              Candidate resumes evaluated through our ATS checker are processed locally inside your web browser using WebAssembly and PDF.js. Your resume text, contact details, and career history are never uploaded to our servers or stored in remote databases.
            </p>
          </div>
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
            <h3 class="font-bold text-blue-600 dark:text-blue-400 text-sm">4. Authoritative Technical Editorial</h3>
            <p class="text-xs text-slate-600 dark:text-slate-400">
              We publish comprehensive, research-backed technical roadmaps, compensation benchmarks, and system design frameworks written specifically for practicing developers rather than generic SEO boilerplate.
            </p>
          </div>
        </div>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">Platform Technology &amp; Engineering Stack</h2>
        <p>
          GetJobLink is engineered as a modern, ultra-fast web application designed to achieve sub-second perceived load times across all devices:
        </p>
        <ul class="list-disc list-inside space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <li><strong>Frontend:</strong> React 19, Vite, and modern Tailwind CSS with automatic system dark mode synchronization.</li>
          <li><strong>Pre-rendering:</strong> Automated static HTML pre-rendering generating crawlable semantic markup and Schema.org structured data for all public routes.</li>
          <li><strong>Data &amp; State:</strong> High-performance in-memory and session caching architecture with stale-while-revalidate semantics.</li>
          <li><strong>Verification Pipeline:</strong> Automated and human-verified ATS requisition checks eliminating expired postings daily.</li>
        </ul>

        <div class="p-5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2 mt-6">
          <h3 class="text-sm font-bold text-blue-900 dark:text-blue-200">Editorial &amp; Verification Leadership</h3>
          <p class="text-xs text-blue-800 dark:text-blue-300 leading-relaxed">
            Founded and directed by <strong>Divyanshu Singh</strong>, GetJobLink is maintained with strict editorial independence. For press inquiries, partnership proposals, or technical corrections, contact us directly at <a href="mailto:editorial@getjoblink.in" class="underline font-bold">editorial@getjoblink.in</a>.
          </p>
        </div>
      </div>
    `
  },
  {
    path: "editorial-policy/index.html",
    title: "Editorial Policy & Verification Standards | GetJobLink Technical Publications",
    desc: "Our curation standards, editorial principles, job verification procedures, and quality guidelines.",
    heading: "Editorial Policy & Verification Standards",
    content: `
      <div class="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          At <strong>GetJobLink</strong>, maintaining authoritative, high-value content is our highest operational priority. This Editorial Policy defines the standards governing our technical publications, compensation benchmark models, and job verification pipelines. We adhere to Google's Helpful Content and Quality Rater guidelines to ensure our platform delivers genuine, human-centric utility.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">1. Job Opportunity Verification Protocol</h2>
        <p>
          Every job opening cataloged on GetJobLink passes through a multi-tiered validation workflow prior to publication:
        </p>
        <ul class="list-disc list-inside space-y-2 text-xs text-slate-600 dark:text-slate-400">
          <li><strong>Host Domain Authenticity:</strong> Requisitions must be hosted directly on official corporate domains (e.g., careers.uber.com, jobs.netflix.com) or certified enterprise ATS subdomains (boards.greenhouse.io, jobs.lever.co, myworkdayjobs.com).</li>
          <li><strong>Direct Application Routing:</strong> We strictly reject third-party agency postings, staffing firm aggregators, or shadow application links that capture candidate resumes before forwarding.</li>
          <li><strong>Active Requisition Probing:</strong> Requisitions are periodically validated against live ATS endpoints to detect filled or closed roles and prevent dead-link candidate frustration.</li>
          <li><strong>Compensation Transparency:</strong> Where employers provide salary bands or when verified data is available from verified industry offers, compensation percentiles are indexed to empower candidate negotiations.</li>
        </ul>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">2. Technical Editorial Standards</h2>
        <p>
          Our technical roadmaps, system design blueprints, and career guides are crafted to provide practical, production-tested guidance:
        </p>
        <ul class="list-disc list-inside space-y-2 text-xs text-slate-600 dark:text-slate-400">
          <li><strong>Actionable Code &amp; Architecture:</strong> We prioritize verifiable code examples (in Python, TypeScript, Java, Go, and SQL) and architectural schematics over generic high-level summaries.</li>
          <li><strong>Original Synthesis:</strong> Content is authored and reviewed by experienced software engineers. We prohibit automated copy-paste scraping and AI hallucination boilerplate.</li>
          <li><strong>Regular Updating Cycles:</strong> Technical guides are reviewed quarterly and updated to reflect current framework releases (e.g., React 19, Java 21, Spring Boot 3.x, Kubernetes 1.30+).</li>
        </ul>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">3. AI Disclosure &amp; Human Editorial Oversight</h2>
        <p>
          While modern software tools assist our team in data formatting and grammar checking, all technical recommendations, algorithmic solutions, and architectural tradeoff analyses are verified and approved by human engineering leads. We believe developer career advice requires human empathy, industry context, and real-world battle-tested experience.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">4. Corrections &amp; Feedback Policy</h2>
        <p>
          We are committed to absolute accuracy. If you notice an error in a technical guide, an expired job posting that slipped past our automated verification, or an inaccurate salary benchmark, email our desk at <a href="mailto:corrections@getjoblink.in" class="text-blue-600 underline font-bold">corrections@getjoblink.in</a>. All credible reports are reviewed and resolved within 48 business hours.
        </p>
      </div>
    `
  },
  {
    path: "privacy/index.html",
    title: "Privacy Policy | GetJobLink Candidate Data & Cookie Disclosures",
    desc: "Comprehensive privacy policy detailing data practices, Google AdSense cookie compliance, zero-tracking commitments, and candidate security.",
    heading: "Privacy Policy & Cookie Disclosures",
    content: `
      <div class="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          <em>Last Updated: February 28, 2026</em>
        </p>
        <p>
          <strong>GetJobLink</strong> ("we," "our," or "us"), accessible via <strong>https://getjoblink.in</strong>, prioritizes the digital privacy and security of job seekers. This Privacy Policy details the types of information we collect, how it is processed, our zero-sale policy regarding candidate data, and our full compliance with Google AdSense advertising policies and international privacy frameworks (including GDPR, CCPA, and India's Digital Personal Data Protection Act).
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">1. Client-Side Resume Processing Guarantee</h2>
        <p>
          The <strong>GetJobLink ATS Resume Evaluator</strong> and <strong>Resume Builder</strong> operate on a privacy-by-design architecture:
        </p>
        <ul class="list-disc list-inside space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <li>When you evaluate a PDF resume, the file is parsed entirely inside your browser's local memory using WebAssembly and PDF.js.</li>
          <li>Your resume text, contact details, past employers, and educational history are <strong>never uploaded to our servers</strong>, never stored in remote databases, and never transmitted to third-party recruitment agencies.</li>
          <li>When you close the browser tab, your uploaded resume data is completely wiped from active memory.</li>
        </ul>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">2. Google AdSense &amp; Advertising Cookies Compliance</h2>
        <p>
          We partner with Google AdSense to serve non-intrusive advertisements that fund our free engineering tools and editorial publications:
        </p>
        <ul class="list-disc list-inside space-y-2 text-xs text-slate-600 dark:text-slate-400">
          <li><strong>Third-Party Vendor Cookies:</strong> Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites across the Internet.</li>
          <li><strong>DoubleClick DART Cookie:</strong> Google's use of advertising cookies enables it and its partners to serve personalized or non-personalized advertisements based on your visit to GetJobLink and other sites.</li>
          <li><strong>Opt-Out of Personalized Advertising:</strong> Users may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-bold">Google Ads Settings</a>. Alternatively, you can opt out of third-party vendor cookies by visiting <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-bold">AboutAds.info</a>.</li>
        </ul>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">3. Analytics &amp; Performance Logging</h2>
        <p>
          We utilize standard web logging and Google Analytics 4 with IP anonymization enabled to monitor aggregate traffic patterns, discover 404 broken links, and measure page loading performance. We do not correlate anonymous IP addresses with individual candidate identities.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">4. User Account Data &amp; Authentication</h2>
        <p>
          When you sign in using Google Authentication to participate in the Job Seekers' Lounge or save target jobs, we store only your public name, email address, and avatar URL provided by Google OAuth. We never request access to your private Google Drive, Gmail messages, or contacts. You may request account deletion at any time by contacting <a href="mailto:privacy@getjoblink.in" class="text-blue-600 underline font-bold">privacy@getjoblink.in</a>.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">5. Grievance Officer &amp; Contact Information</h2>
        <p>
          In accordance with Information Technology Rules, the name and contact details of our designated Privacy &amp; Grievance Officer are provided below:
        </p>
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
          <p><strong>Officer:</strong> Divyanshu Singh</p>
          <p><strong>Designation:</strong> Founder &amp; Privacy Officer, GetJobLink</p>
          <p><strong>Email:</strong> <a href="mailto:privacy@getjoblink.in" class="text-blue-600 underline">privacy@getjoblink.in</a></p>
          <p><strong>Location:</strong> Lucknow, Uttar Pradesh, India - 226010</p>
        </div>
      </div>
    `
  },
  {
    path: "terms/index.html",
    title: "Terms of Service | GetJobLink Candidate Agreement & Disclosures",
    desc: "Terms and conditions governing the use of GetJobLink career discovery services, editorial guides, and technical tools.",
    heading: "Terms of Service",
    content: `
      <div class="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          <em>Last Updated: February 28, 2026</em>
        </p>
        <p>
          Welcome to <strong>GetJobLink</strong> (https://getjoblink.in). By accessing or utilizing our website, technical career guides, salary benchmark engine, or ATS resume evaluation tools, you acknowledge that you have read, understood, and agreed to be bound by these Terms of Service.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">1. Nature of the Service</h2>
        <p>
          GetJobLink operates strictly as an independent informational directory and technical career publication platform. We aggregate and link directly to official employer career requisitions for candidate convenience. <strong>GetJobLink is not an employment agency, headhunting firm, or recruitment broker.</strong> We do not conduct hiring interviews, make employment decisions, or collect candidate application fees.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">2. Zero-Fee Commitment</h2>
        <p>
          All candidate-facing features—including searching verified jobs, analyzing resumes with our ATS evaluator, browsing compensation percentiles, and reading career roadmaps—are provided free of charge. You agree never to pay any third party claiming to represent GetJobLink for interview guarantees or placement services.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">3. Intellectual Property Rights</h2>
        <p>
          All original editorial articles, research benchmarks, code snippets, graphics, and architectural designs published on GetJobLink are the intellectual property of GetJobLink and its founder, protected under applicable copyright and intellectual property laws. Third-party company names, trademarks, and logos (e.g., Google, Microsoft, Amazon, Workday, Greenhouse) referenced on the platform remain the property of their respective trademark holders and are utilized solely for descriptive identification purposes.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">4. Disclaimer of Warranties &amp; Limitation of Liability</h2>
        <p>
          GetJobLink makes reasonable efforts to verify that listed job opportunities are active and direct. However, job availability, compensation terms, and hiring decisions are subject to rapid change by hiring employers. All services and publications are provided on an "as is" and "as available" basis without warranties of any kind. GetJobLink shall not be liable for any indirect, incidental, or consequential damages arising from reliance upon platform content.
        </p>
      </div>
    `
  },
  {
    path: "contact/index.html",
    title: "Contact GetJobLink | Editorial Desk, Support & Feedback",
    desc: "Get in touch with the GetJobLink team for editorial feedback, broken link reports, publisher inquiries, or developer support.",
    heading: "Contact & Editorial Support",
    content: `
      <div class="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          We welcome direct communication from candidates, engineering hiring managers, technical writers, and publisher partners. Whether you have feedback on a career guide, noticed an expired requisition, or wish to contribute a roadmap, reach out to our desk.
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 shadow-2xs">
            <h3 class="font-bold text-slate-900 dark:text-white text-sm">General &amp; Candidate Support</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Questions regarding ATS checker parsing, bug reports, or feature suggestions.
            </p>
            <p class="text-xs font-mono pt-2">
              <a href="mailto:support@getjoblink.in" class="text-blue-600 dark:text-blue-400 font-bold underline">support@getjoblink.in</a>
            </p>
          </div>

          <div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 shadow-2xs">
            <h3 class="font-bold text-slate-900 dark:text-white text-sm">Editorial &amp; Press Desk</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Technical corrections, roadmap contributions, compensation benchmark inquiries, or media citations.
            </p>
            <p class="text-xs font-mono pt-2">
              <a href="mailto:editorial@getjoblink.in" class="text-blue-600 dark:text-blue-400 font-bold underline">editorial@getjoblink.in</a>
            </p>
          </div>
        </div>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">Response Time Commitment</h2>
        <p>
          Our technical desk operates Monday through Saturday, 09:00 to 18:00 IST. We commit to reviewing and responding to all candidate inquiries, broken link reports, and partnership messages within <strong>24 to 48 business hours</strong>.
        </p>

        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
          <p class="font-bold text-slate-800 dark:text-slate-200">Office &amp; Engineering Headquarters</p>
          <p class="text-slate-500 dark:text-slate-400">GetJobLink Digital Publishing</p>
          <p class="text-slate-500 dark:text-slate-400">Lucknow, Uttar Pradesh, India - 226010</p>
        </div>
      </div>
    `
  },
  {
    path: "disclaimer/index.html",
    title: "Zero-Fee Guarantee & Legal Disclaimer | GetJobLink",
    desc: "GetJobLink zero fee guarantee, non-affiliation disclosures, recruitment fraud prevention, and safety guidelines.",
    heading: "Zero-Fee Guarantee & Recruitment Disclaimer",
    content: `
      <div class="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          <strong>GetJobLink</strong> is dedicated to candidate protection and ethical hiring transparency. This disclaimer outlines our zero-fee commitment, employer relationships, and critical safety guidelines to protect job seekers from employment fraud.
        </p>

        <div class="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2">
          <h2 class="font-black text-amber-900 dark:text-amber-200 text-sm uppercase tracking-wider">Critical Candidate Safety Notice</h2>
          <p class="text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
            <strong>Legitimate technology employers never charge application fees, training charges, security deposits, or laptop processing fees.</strong> If any individual or recruitment agency asks you for payment in exchange for interview scheduling, offer letters, or placement guarantees, cease communication immediately and report the scam.
          </p>
        </div>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">Direct Requisition Links</h2>
        <p>
          Hyperlinks published on GetJobLink redirect candidates directly to third-party employer career websites and verified applicant tracking systems. GetJobLink does not act as an agent, broker, or employer representative for any listed organization. All hiring decisions, interview criteria, and employment offers remain the exclusive prerogative of the respective hiring entities.
        </p>

        <h2 class="text-xl font-bold text-slate-900 dark:text-white pt-4 border-t border-slate-100 dark:border-slate-800">Trademark Disclosures</h2>
        <p>
          All corporate trademarks, logos, and brand emblems displayed on GetJobLink are the registered intellectual property of their respective corporate owners. Their mention on this platform is strictly for factual identification of active hiring requisitions and does not imply sponsorship, endorsement, or formal affiliation.
        </p>
      </div>
    `
  },
  {
    path: "typing-speed-test/index.html",
    title: "Free Typing Speed Test for Developers & Tech Candidates | GetJobLink",
    desc: "Test your Words Per Minute (WPM) and typing accuracy with real-world software engineering terminology, code concepts, and technical prompts.",
    heading: "Typing Speed Test for Developers & Tech Candidates",
    content: `
      <div class="space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          Benchmark your keyboard typing velocity (Words Per Minute) and accuracy with real-world software engineering terminology, system design patterns, and coding interview prompts.
        </p>
        <div class="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-3">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">Why Typing Velocity Matters for Software Engineers</h2>
          <p>
            When developer typing speed exceeds 60 WPM, translating mental code architecture into editor buffers becomes seamless, avoiding distraction while coding. Fast typing also accelerates asynchronous pull request documentation, RFC authoring, and 45-minute live coding interview rounds.
          </p>
        </div>
      </div>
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

// Also create aliases for /privacy-policy, /terms-and-conditions, and /typing-test
writeStaticFile("privacy-policy/index.html", fs.readFileSync(path.join(DIST_DIR, "privacy/index.html"), "utf-8"));
writeStaticFile("terms-and-conditions/index.html", fs.readFileSync(path.join(DIST_DIR, "terms/index.html"), "utf-8"));
writeStaticFile("typing-test/index.html", fs.readFileSync(path.join(DIST_DIR, "typing-speed-test/index.html"), "utf-8"));

// 6. Pre-render Primary Regional Feeds & Programmatic SEO Category Hubs
const CORE_FEEDS = [
  {
    route: "jobs/india",
    title: "Indian Tech Jobs | Verified Daily Openings in Bengaluru, Hyderabad & NCR | GetJobLink",
    description: "Discover daily verified tech jobs across India's top tech hubs. Direct ATS application links to startups, MNCs, and GCCs with zero application fees.",
    heading: "Indian Tech Jobs — Verified Direct ATS Openings",
    intro: "Direct company career requisitions across Bengaluru, Hyderabad, Pune, Delhi NCR, and Chennai with 100% direct official apply links and zero recruiter middlemen.",
  },
  {
    route: "jobs/remote",
    title: "Remote Tech Jobs Worldwide | Verified Work-From-Anywhere Roles | GetJobLink",
    description: "Curated 100% remote software developer and engineering positions. Direct company application links for distributed teams with global pay.",
    heading: "100% Remote Software Engineering Jobs Worldwide",
    intro: "Explore distributed and work-from-anywhere engineering roles across startups and global technology companies hiring directly via official ATS portals.",
  },
  {
    route: "jobs/world",
    title: "International Tech Jobs | Global Software Engineering Roles | GetJobLink",
    description: "Verified international software engineering opportunities across US, UK, Europe, Canada & Singapore with direct employer application links.",
    heading: "International & Worldwide Software Engineering Jobs",
    intro: "Direct official career links to international technology positions across North America, Europe, and APAC.",
  },
];

CORE_FEEDS.forEach((feed) => {
  const html = `
    <main class="max-w-6xl mx-auto px-6 py-12 space-y-6">
      <nav aria-label="Breadcrumb" class="text-xs text-slate-500"><a href="/">Home</a> &rsaquo; <span>${escapeHtml(feed.heading)}</span></nav>
      <h1 class="text-3xl font-black text-slate-900 dark:text-white">${escapeHtml(feed.heading)}</h1>
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(feed.intro)}</p>
      <div class="flex flex-wrap gap-2 pt-2 text-xs">
        <a href="/jobs/fresher" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">Fresher SDE Jobs</a>
        <a href="/jobs/software-engineer" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">Software Engineer</a>
        <a href="/jobs/full-stack-developer" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">Full-Stack Developer</a>
        <a href="/jobs/remote" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">Remote Jobs</a>
        <a href="/ats-checker" class="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950 font-bold text-blue-700">ATS Score Evaluator</a>
      </div>
    </main>
  `;
  const rendered = renderPage({
    title: feed.title,
    description: feed.description,
    canonicalUrl: `https://getjoblink.in/${feed.route}`,
    bodyHtml: html,
  });
  writeStaticFile(`${feed.route}/index.html`, rendered);
});

Object.values(SEO_CATEGORIES).forEach((cat) => {
  const relatedLinks = (cat.relatedSlugs || [])
    .map((s) => SEO_CATEGORIES[s])
    .filter(Boolean)
    .map((r) => `<a href="/jobs/${escapeHtml(r.slug)}" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-xs">${escapeHtml(r.shortLabel)}</a>`)
    .join("");

  const html = `
    <main class="max-w-6xl mx-auto px-6 py-12 space-y-6">
      <nav aria-label="Breadcrumb" class="text-xs text-slate-500"><a href="/">Home</a> &rsaquo; <a href="/jobs/india">Jobs</a> &rsaquo; <span>${escapeHtml(cat.shortLabel)}</span></nav>
      <h1 class="text-3xl font-black text-slate-900 dark:text-white">${escapeHtml(cat.heading)}</h1>
      <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(cat.intro)}</p>
      <div class="flex flex-wrap gap-2">${cat.topSkills.map((s) => `<span class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">${escapeHtml(s)}</span>`).join("")}</div>
      <div class="flex flex-wrap gap-2 pt-4">${relatedLinks}</div>
    </main>
  `;

  const rendered = renderPage({
    title: /getjoblink/i.test(cat.title) ? cat.title : `${cat.title} | GetJobLink`,
    description: cat.metaDescription,
    canonicalUrl: `https://getjoblink.in/jobs/${cat.slug}`,
    bodyHtml: html,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: cat.heading,
      description: cat.metaDescription,
      url: `https://getjoblink.in/jobs/${cat.slug}`,
    },
  });
  writeStaticFile(`jobs/${cat.slug}/index.html`, rendered);
});

console.log("✨ Pre-rendering successfully completed for all pages!");
