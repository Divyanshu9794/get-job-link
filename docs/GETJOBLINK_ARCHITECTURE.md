# GetJobLink 2.0 — Architecture Overview

**Date:** 2026-12-23  
**Phase:** Phase 0 (Audit & Architecture Baseline)  
**Production URL:** https://getjoblink.in/  
**Firebase Project:** `get-job-link`

---

## 1. Existing Stack (Preserved)

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Frontend Framework | React | 19.2.7 | SPA with `BrowserRouter` and lazy-loaded routes |
| Build Tool | Vite | 8.1.0 | Custom dev middleware for GA4, Fantastic Jobs, Jobfound |
| Styling | Tailwind CSS | 4.3.1 | `@tailwindcss/vite`, class-based dark mode |
| Routing | React Router DOM | 7.18.6 | 35+ routes preserved for backward compatibility |
| Icons | Lucide React | 1.22.0 | Vendor chunked (`vendor-icons`) |
| PDF Parsing | pdfjs-dist | 6.1.200 | Vendor chunked (`vendor-pdfjs`), client-side resume extraction |
| Backend / BaaS | Firebase | 12.15.0 | Auth (Google), Cloud Firestore, Storage, Hosting, Analytics |
| Cloud Functions | Firebase Functions (Node 20) | 5.1.1 | `analyzeATS` (Gemini 2.5 Flash), Jobfound sync, Brevo email, GA4 reports |
| Email Delivery | Brevo + GitHub Actions | — | Daily (8:00 PM IST), weekly digest, instant alerts, unsubscribe HMAC |
| SEO / Prerender | Custom scripts | — | `generate-sitemap.js`, `prerender.js`, `jobs-snapshot.json` |
| Testing | Node built-in test runner | — | 93 passing tests in `src/utils/__tests__/*.test.js` |

---

## 2. Routing & Entry Points

- `/` → `JobListingPage` (default India category; synchronously loaded for fast LCP)
- `/jobs/india`, `/jobs/world`, `/jobs/remote` → `JobListingPage`
- `/jobs/:categorySlug`, `/jobs/india/:categorySlug` → `SeoJobCategoryPage`
- `/job/:jobId` → `JobDetailPage`
- `/hiring-radar`, `/hiring-radar/company/:companySlug`, `/companies`, `/companies/:companySlug`
- `/career-companion` → Overview, JobFit Check, Skill Roadmap, Interview Prep, Application Tracker
- `/resume`, `/ats-checker`, `/salary-benchmark`, `/typing-speed-test`
- `/for-you`, `/alerts`, `/daily-jobs`, `/collections`, `/opportunity-map`, `/opportunity-forecast`
- `/community`, `/career-guides`, `/passport`, `/project-proof`, `/missions`, `/skill-dna`
- `/profile`, `/profile/saved-jobs`, `/admin`, `/unsubscribe`

**Legacy/Unused:** `src/components/HomePage.jsx` is not routed in `src/App.jsx` and can be safely archived/ignored without breaking any URL.

---

## 3. Data Flow & Shared Caching

```text
GitHub Actions / Cloud Functions (Jobfound + Manual Admin Staging)
        │
        ▼
   Cloud Firestore (`jobs`, `staging_jobs`, `hiring_radar_metadata`)
        │
        ├──► Build-time snapshot (`public/data/jobs-snapshot.json` + `sitemap.xml`)
        └──► Client `sharedJobsService.js` (0ms memory/snapshot hydration + Firestore refresh)
                  │
                  ├──► Job Discovery (`JobListingPage`, `SeoJobCategoryPage`)
                  ├──► Career Intelligence (`CareerCompanionPage`, `ForYouFeedPage`)
                  └──► Hiring Radar (`HiringRadarPage`, `CompanyIntelligencePage`)
```

---

## 4. Planned 2.0 Architecture Additions

1. **Design Token Layer (`src/index.css`)** — CSS custom properties for deep-navy hero surfaces, glassmorphism, electric blue/violet accents, shadows, typography, animation timing, and `prefers-reduced-motion` support.
2. **Modular 3D Visual Layer (`src/components/three/`)** — Lazy-loaded, WebGL-safe interactive 3D visualizations using **CSS 3D / Canvas 2D / lightweight WebGL** with zero unnecessary bloat:
   - `CareerHero3D.jsx` (interactive pointer-driven parallax 3D career dashboard with floating live job cards, connection nodes, ambient particles, and reduced-motion/low-end fallback)
   - `HiringRadar3D.jsx` (Phase 4 upgrade for `/hiring-radar`)
   - `SkillMatchingScene.jsx` & `ResumeScanner3D.jsx` (Phase 4 upgrades)
   - *Decision:* Start Phase 1 with a GPU-accelerated, zero-dependency interactive 3D canvas + CSS 3D perspective system (`perspective`, `rotateX/Y`, `translateZ`) so bundle size stays tiny and LCP remains fast. Evaluate adding `three` / `@react-three/fiber` only if a dedicated route needs complex GLTF meshes.
3. **Reusable Section Components (`src/components/home/`)** — Modular homepage sections connected to real Firestore/snapshot data (no mock stats).
4. **No Paid Services Added** — All Phase 1 enhancements run on existing Firebase Hosting + Firestore free-tier-friendly reads.

---

## 5. Build & Verification Commands

- `npm run dev` — Local Vite dev server with GA4 & Jobfound proxies
- `npm test` — Run all 93+ Node unit tests
- `npm run build` — Generate sitemap, Vite production bundle, and prerender static HTML
- `npm run lint` — ESLint checks
