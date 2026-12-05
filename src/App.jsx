import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FloatingFeedbackWidget from "./components/FloatingFeedbackWidget";
import ConversionNudgeBanner from "./components/ConversionNudgeBanner";
import ErrorBoundary from "./components/ErrorBoundary";
import PageUsageTracker from "./components/PageUsageTracker";

// Critical landing page loaded synchronously for immediate render
import JobListingPage from "./pages/JobListingPage";

// Other pages code-split dynamically
const JobDetailPage = lazy(() => import("./pages/JobDetailPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ResumePage = lazy(() => import("./pages/ResumePage"));
const AtsCheckerPage = lazy(() => import("./pages/AtsCheckerPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const CareerGuidesPage = lazy(() => import("./pages/CareerGuidesPage"));
const CareerGuideDetailPage = lazy(() => import("./pages/CareerGuideDetailPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const DisclaimerPage = lazy(() => import("./pages/DisclaimerPage"));
const EditorialPolicyPage = lazy(() => import("./pages/EditorialPolicyPage"));
const HiringRadarPage = lazy(() => import("./pages/HiringRadarPage"));
const CompanyIntelligencePage = lazy(() => import("./pages/CompanyIntelligencePage"));
const ForYouFeedPage = lazy(() => import("./pages/ForYouFeedPage"));
const JobAlertsPage = lazy(() => import("./pages/JobAlertsPage"));
const SeoJobCategoryPage = lazy(() => import("./pages/SeoJobCategoryPage"));
const UnsubscribePage = lazy(() => import("./pages/UnsubscribePage"));
const OpportunityMapPage = lazy(() => import("./pages/OpportunityMapPage"));
const JobDropPage = lazy(() => import("./pages/JobDropPage"));
const JobBundlesPage = lazy(() => import("./pages/JobBundlesPage"));
const HiringLeaderboardPage = lazy(() => import("./pages/HiringLeaderboardPage"));
const CompaniesDirectoryPage = lazy(() => import("./pages/CompaniesDirectoryPage"));
const PassportPage = lazy(() => import("./pages/PassportPage"));
const ProjectProofPage = lazy(() => import("./pages/ProjectProofPage"));
const MissionsPage = lazy(() => import("./pages/MissionsPage"));
const SkillDnaPage = lazy(() => import("./pages/SkillDnaPage"));
const CommunityPage = lazy(() => import("./pages/CommunityPage"));
const OpportunityUnlockerPage = lazy(() => import("./pages/OpportunityUnlockerPage"));
const OpportunityForecastPage = lazy(() => import("./pages/OpportunityForecastPage"));
const SalaryBenchmarkPage = lazy(() => import("./pages/SalaryBenchmarkPage"));
const TypingSpeedTestPage = lazy(() => import("./pages/TypingSpeedTestPage"));

function PageLoading() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PageUsageTracker />
        <ThemeProvider>
          <ToastProvider>
            <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-150 antialiased selection:bg-blue-100 selection:text-blue-900 dark:selection:bg-blue-900 dark:selection:text-blue-100">
            {/* Responsive Navbar with Single Login & Profile Dropdown */}
            <Navbar />

            {/* Application Routes */}
            <div className="flex-1">
              <ErrorBoundary>
                <Suspense fallback={<PageLoading />}>
                <Routes>
                  {/* Home & Job Categories */}
                  <Route path="/" element={<JobListingPage />} />
                  <Route path="/jobs/india" element={<JobListingPage />} />
                  <Route path="/jobs/world" element={<JobListingPage />} />
                  <Route path="/jobs/remote" element={<JobListingPage />} />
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
                  <Route path="*" element={<Navigate to="/jobs/india" replace />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
            </div>

            {/* Global Footer */}
            <Footer />

            {/* Global Floating Feedback Widget */}
            <FloatingFeedbackWidget />

            {/* Non-intrusive Post-Apply / LinkedIn Alert Conversion Nudge */}
            <ConversionNudgeBanner />
          </div>
        </ToastProvider>
      </ThemeProvider>
    </AuthProvider>
    </BrowserRouter>
  );
}
