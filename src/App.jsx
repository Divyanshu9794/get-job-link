import { Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazyWithRetry } from "./utils/lazyWithRetry";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FloatingFeedbackWidget from "./components/FloatingFeedbackWidget";
import ConversionNudgeBanner from "./components/ConversionNudgeBanner";
import CookieConsentBanner from "./components/CookieConsentBanner";
import ErrorBoundary from "./components/ErrorBoundary";
import PageUsageTracker from "./components/PageUsageTracker";
import Global3DScene from "./components/three/Global3DScene";
import PageTransition3D from "./components/three/PageTransition3D";

// Critical landing page loaded synchronously for immediate render
import JobListingPage from "./pages/JobListingPage";

// Other pages code-split dynamically with automatic stale-chunk recovery
const JobDetailPage = lazyWithRetry(() => import("./pages/JobDetailPage"));
const AdminPage = lazyWithRetry(() => import("./pages/AdminPage"));
const AboutPage = lazyWithRetry(() => import("./pages/AboutPage"));
const ResumePage = lazyWithRetry(() => import("./pages/ResumePage"));
const AtsCheckerPage = lazyWithRetry(() => import("./pages/AtsCheckerPage"));
const PrivacyPage = lazyWithRetry(() => import("./pages/PrivacyPage"));
const TermsPage = lazyWithRetry(() => import("./pages/TermsPage"));
const ProfilePage = lazyWithRetry(() => import("./pages/ProfilePage"));
const CareerGuidesPage = lazyWithRetry(() => import("./pages/CareerGuidesPage"));
const CareerGuideDetailPage = lazyWithRetry(() => import("./pages/CareerGuideDetailPage"));
const ContactPage = lazyWithRetry(() => import("./pages/ContactPage"));
const DisclaimerPage = lazyWithRetry(() => import("./pages/DisclaimerPage"));
const EditorialPolicyPage = lazyWithRetry(() => import("./pages/EditorialPolicyPage"));
const HiringRadarPage = lazyWithRetry(() => import("./pages/HiringRadarPage"));
const CompanyIntelligencePage = lazyWithRetry(() => import("./pages/CompanyIntelligencePage"));
const ForYouFeedPage = lazyWithRetry(() => import("./pages/ForYouFeedPage"));
const JobAlertsPage = lazyWithRetry(() => import("./pages/JobAlertsPage"));
const SeoJobCategoryPage = lazyWithRetry(() => import("./pages/SeoJobCategoryPage"));
const UnsubscribePage = lazyWithRetry(() => import("./pages/UnsubscribePage"));
const OpportunityMapPage = lazyWithRetry(() => import("./pages/OpportunityMapPage"));
const JobDropPage = lazyWithRetry(() => import("./pages/JobDropPage"));
const JobBundlesPage = lazyWithRetry(() => import("./pages/JobBundlesPage"));
const HiringLeaderboardPage = lazyWithRetry(() => import("./pages/HiringLeaderboardPage"));
const CompaniesDirectoryPage = lazyWithRetry(() => import("./pages/CompaniesDirectoryPage"));
const PassportPage = lazyWithRetry(() => import("./pages/PassportPage"));
const ProjectProofPage = lazyWithRetry(() => import("./pages/ProjectProofPage"));
const MissionsPage = lazyWithRetry(() => import("./pages/MissionsPage"));
const SkillDnaPage = lazyWithRetry(() => import("./pages/SkillDnaPage"));
const CommunityPage = lazyWithRetry(() => import("./pages/CommunityPage"));
const OpportunityUnlockerPage = lazyWithRetry(() => import("./pages/OpportunityUnlockerPage"));
const OpportunityForecastPage = lazyWithRetry(() => import("./pages/OpportunityForecastPage"));
const SalaryBenchmarkPage = lazyWithRetry(() => import("./pages/SalaryBenchmarkPage"));
const TypingSpeedTestPage = lazyWithRetry(() => import("./pages/TypingSpeedTestPage"));
const CareerCompanionPage = lazyWithRetry(() => import("./pages/CareerCompanionPage"));
const NotFoundPage = lazyWithRetry(() => import("./pages/NotFoundPage"));

function PageLoading() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    // Always jump immediately to the top on route change so the user sees the new page right away
    window.scrollTo(0, 0);

    if (!hash) return;
    const targetId = hash.slice(1);
    let attempts = 0;
    let timerId;

    const tryScrollToHash = () => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      // Retry briefly while lazy-loaded route chunks mount into the DOM
      if (attempts < 25) {
        attempts++;
        timerId = setTimeout(tryScrollToHash, 60);
      }
    };

    timerId = setTimeout(tryScrollToHash, 40);
    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, [pathname, hash]);

  return null;
}

function AppRoutesShell() {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <ScrollToTop />
      <Suspense fallback={<PageLoading />}>
        <PageTransition3D routeKey={location.pathname}>
        <Routes>
                  {/* Home & Job Categories */}
                  <Route path="/" element={<JobListingPage />} />
                  <Route path="/jobs/india" element={<JobListingPage />} />
                  <Route path="/jobs/world" element={<JobListingPage />} />
                  <Route path="/jobs/worldwide" element={<Navigate to="/jobs/world" replace />} />
                  <Route path="/jobs/remote" element={<JobListingPage />} />
                  <Route path="/jobs/india/:categorySlug" element={<SeoJobCategoryPage />} />
                  <Route path="/jobs/:categorySlug" element={<SeoJobCategoryPage />} />

                  {/* Personalized For You Feed */}
                  <Route path="/for-you" element={<ForYouFeedPage />} />

                  {/* Candidate Workflow: Smart Job Alerts */}
                  <Route path="/alerts" element={<JobAlertsPage />} />

                  {/* Dedicated Job Detail Route */}
                  <Route path="/job/:jobId" element={<JobDetailPage />} />

                  {/* Public Hiring Radar, Opportunity Map & Intelligence */}
                  <Route path="/opportunity-map" element={<OpportunityMapPage />} />
                  <Route path="/hiring-radar" element={<HiringRadarPage />} />
                  <Route path="/hiring-radar/company/:companySlug" element={<CompanyIntelligencePage />} />
                  <Route path="/hiring-leaderboard" element={<HiringLeaderboardPage />} />
                  <Route path="/daily-jobs" element={<JobDropPage />} />
                  <Route path="/job-drops" element={<JobDropPage />} />
                  <Route path="/collections" element={<JobBundlesPage />} />
                  <Route path="/collections/:collectionSlug" element={<JobBundlesPage />} />
                  <Route path="/opportunity-forecast" element={<OpportunityForecastPage />} />
                  <Route path="/companies" element={<CompaniesDirectoryPage />} />
                  <Route path="/companies/:companySlug" element={<CompanyIntelligencePage />} />

                  {/* Community & Anonymous Discussions */}
                  <Route path="/community" element={<CommunityPage />} />
                  <Route path="/community/:postId" element={<CommunityPage />} />

                  {/* Candidate Identity, Proof & Advancement Tools */}
                  <Route path="/passport" element={<PassportPage />} />
                  <Route path="/passport/:id" element={<PassportPage />} />
                  <Route path="/project-proof" element={<ProjectProofPage />} />
                  <Route path="/missions" element={<MissionsPage />} />
                  <Route path="/skill-dna" element={<SkillDnaPage />} />
                  <Route path="/opportunity-unlocker" element={<OpportunityUnlockerPage />} />

                  {/* Editorial Career Guides */}
                  <Route path="/career-guides" element={<CareerGuidesPage />} />
                  <Route path="/career-guides/:slug" element={<CareerGuideDetailPage />} />

                  {/* Candidate Tools */}
                  <Route path="/career-companion" element={<CareerCompanionPage />} />
                  <Route path="/resume" element={<ResumePage />} />
                  <Route path="/ats-checker" element={<AtsCheckerPage />} />
                  <Route path="/salary-benchmark" element={<SalaryBenchmarkPage />} />
                  <Route path="/typing-speed-test" element={<TypingSpeedTestPage />} />
                  <Route path="/typing-test" element={<TypingSpeedTestPage />} />

                  {/* User Profile & Saved Jobs */}
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/profile/saved-jobs" element={<ProfilePage />} />

                  {/* About, Contact & Trust Pages */}
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/disclaimer" element={<DisclaimerPage />} />
                  <Route path="/editorial-policy" element={<EditorialPolicyPage />} />

                  {/* Legal Pages with Aliases */}
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/privacy-policy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/terms-and-conditions" element={<TermsPage />} />
                  <Route path="/unsubscribe" element={<UnsubscribePage />} />

                  {/* Separate Secure Admin Gateway */}
                  <Route path="/admin" element={<AdminPage />} />

                  {/* Fallback */}
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
        </PageTransition3D>
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PageUsageTracker />
        <ThemeProvider>
          <ToastProvider>
            <div className="relative isolate min-h-screen flex flex-col bg-slate-50 dark:bg-[#050b18] text-slate-800 dark:text-slate-100 transition-colors duration-150 antialiased selection:bg-blue-100 selection:text-blue-900 dark:selection:bg-blue-900 dark:selection:text-blue-100">
              {/* Shared Global 3D Spatial Backdrop */}
              <Global3DScene />

              {/* Responsive Navbar with Single Login & Profile Dropdown */}
              <Navbar />

              {/* Application Routes (no z-index wrapper so fixed z-50 modals always sit above Navbar & Footer) */}
              <div className="flex-1">
                <AppRoutesShell />
              </div>

            {/* Global Footer */}
            <Footer />

            {/* Global Floating Feedback Widget */}
            <FloatingFeedbackWidget />

            {/* Non-intrusive Post-Apply / LinkedIn Alert Conversion Nudge */}
            <ConversionNudgeBanner />

            {/* Google Consent Mode v2 Banner */}
            <CookieConsentBanner />
          </div>
        </ToastProvider>
      </ThemeProvider>
    </AuthProvider>
    </BrowserRouter>
  );
}
