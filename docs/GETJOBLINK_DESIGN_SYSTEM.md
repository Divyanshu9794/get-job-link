# GetJobLink 2.0 — Design System Specification

**Visual Direction:** Apple-quality clarity + Linear/Vercel precision + Stripe storytelling + interactive 3D depth.

---

## 1. Color Palette (Light + Dark Hybrid)

- **Hero & Showcase Surfaces:** Deep navy `#070d1d` → `#0d1730` → `#131b3a` with ambient electric blue (`#3b82f6`) & violet (`#7c3aed`) radial glow.
- **Functional Content Surfaces (Light Mode):** Clean white `#ffffff` cards on `#f8fafc` canvas with subtle `#e2e8f0` hairline borders.
- **Functional Content Surfaces (Dark Mode):** `#0f172a` cards on `#020617` canvas with `#1e293b` borders.
- **Accents:**
  - Primary Electric Blue: `#2563eb` (hover `#1d4ed8`)
  - Secondary Violet: `#7c3aed` (hover `#6d28d9`)
  - Success / Verified ATS: `#10b981`
  - Warning / Trending: `#f59e0b`

---

## 2. Typography

- System-UI / Inter-compatible crisp stack with tight display tracking (`tracking-tight`).
- Hero H1: `text-3xl sm:text-5xl font-black leading-[1.08]`
- Section H2: `text-xl sm:text-2xl font-black tracking-tight`
- Body copy: `text-sm sm:text-base leading-relaxed`
- Micro labels / badges: `text-[11px] font-bold uppercase tracking-wider`

---

## 3. Elevation, Radius & Glassmorphism

- **Glass Surface (Hero):** `rgba(255, 255, 255, 0.06)` background, `1px solid rgba(255, 255, 255, 0.12)` border, `backdrop-filter: blur(14px)`.
- **Card Radius:** `rounded-2xl` (16px) for primary cards, `rounded-xl` (12px) for inputs/buttons, `rounded-full` for pills/badges.
- **3D Tilt & Elevation:** Subtle CSS 3D transforms (`perspective(1200px)`, `rotateX`, `rotateY`, `translateZ`) on desktop pointer move; gracefully disabled on mobile touch and `prefers-reduced-motion: reduce`.

---

## 4. Motion Principles

- Fast, crisp easing (`cubic-bezier(0.22, 1, 0.36, 1)`).
- Ambient hero particles & floating cards move slowly and gently.
- **No scroll-jacking.**
- **Strict `prefers-reduced-motion` compliance** — animations halt automatically for users requesting reduced motion.
