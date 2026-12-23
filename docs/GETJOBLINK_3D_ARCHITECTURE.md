# GetJobLink 2.0 — Full Website 3D Architecture & Route Plan

**Date:** 2026-12-23  
**Goal:** Cohesive, fast, accessible spatial 3D career operating system across every route without breaking SEO, Firebase auth, or job discovery speed.

---

## 1. Core Rendering Architecture

To prevent browser WebGL context exhaustion (typically capped at 8–16 contexts) and preserve Core Web Vitals, GetJobLink 2.0 uses a **single shared ambient renderer + GPU-accelerated CSS 3D composition**:

1. **`Global3DScene.jsx`** (Mounted once in `App.jsx`):
   - Single fixed-position `<canvas>` behind all routes with 3D-projected floating geometric nodes, constellation links, ambient radial lighting, and desktop pointer parallax.
   - Adaptive density (`<= 42` nodes desktop, `<= 16` mobile), auto-pauses when tab is hidden (`visibilitychange`), halts completely under `prefers-reduced-motion: reduce`.
2. **`GlassPanel3D.jsx`** — Reusable spatial glass container with optional subtle pointer-driven `rotateX`/`rotateY` tilt and specular highlight sheen.
3. **`FloatingJobCard3D.jsx`** — Lightweight 3D tilt/depth wrapper integrated into `JobCard.jsx` across all listing, search, category, and recommendation views.
4. **`PageTransition3D.jsx`** — Non-blocking spatial depth-fade entrance transition keyed by route pathname (full back/forward support, zero scroll-jacking).
5. **Interactive Data-Driven 3D Modules (Lazy-Loaded)**:
   - `CareerHero3D.jsx` — Homepage hero 3D career dashboard (real jobs, live skills, remote/fresher counts).
   - `HiringRadar3D.jsx` — Orbital interactive radar visualizing **real** hiring companies & activity rings on `/hiring-radar`.
   - `ApplicationJourney3D.jsx` — 3D stage pipeline (`Saved → Applied → Assessment → Interview → Offer`) on `/career-companion`.
   - `ResumeScanner3D.jsx` — Floating 3D document with real-state scanning beam on `/ats-checker`.

---

## 2. Route-by-Route Transformation Status

| Route(s) | 3D Identity & Modules | Status |
|---|---|---|
| **Global Shell (All 35+ routes)** | `Global3DScene` ambient 3D canvas + `PageTransition3D` + floating glass `Navbar` | Phase 1 (Now) |
| `/` (Homepage) | Deep-navy 3D Hero (`CareerHero3D`), floating `JobCard`, modular `HomepageSections` | Live |
| `/jobs/india`, `/jobs/world`, `/jobs/remote`, `/jobs/:slug` | Spatial `JobCard` hover tilt + frosted glass filters over `Global3DScene` | Phase 1 (Now) |
| `/hiring-radar` | Interactive orbital `HiringRadar3D` backed by real `radarData` + accessible company grid | Phase 2 (Now) |
| `/career-companion` | Interactive `ApplicationJourney3D` pipeline + spatial JobFit/Roadmap/Prep tabs | Phase 2 (Now) |
| `/ats-checker` | `ResumeScanner3D` floating document & live scan beam | Phase 2 (Now) |
| `/job/:jobId`, `/companies/*`, `/profile`, `/community`, `/admin`, `/career-guides/*`, `/resume` | Unified spatial glass surfaces, `Global3DScene` depth backdrop, `PageTransition3D` | Phase 1–3 |

---

## 3. Performance, Mobile & Accessibility Guarantees

- **Zero extra WebGL context risk** and **zero heavy 3D bundle bloat** (no multi-megabyte GLTF downloads required for initial render).
- **Mobile optimization**: Reduced node count, touch-friendly layout, mouse tilt disabled on coarse pointers (`window.innerWidth < 1024`).
- **Accessibility**: Full keyboard navigation, high-contrast typography, semantic HTML, `prefers-reduced-motion` disables ambient motion and 3D tilt, static data alternatives beside every visualization.
- **No Paid Infrastructure / No Production Deploy** without explicit approval.
