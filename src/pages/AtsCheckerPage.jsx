import { Link } from "react-router-dom";
import AtsChecker from "../components/AtsChecker";
import SEO from "../components/SEO";
import ResumeScanner3D from "../components/three/ResumeScanner3D";

export default function AtsCheckerPage() {
  return (
    <div className="min-h-screen bg-transparent py-8 px-4 sm:px-6 transition-colors duration-200 space-y-8">
      <SEO
        title="AI ATS Score Evaluator & Resume Keyword Matcher"
        description="Upload your resume PDF or paste text to evaluate your ATS compatibility score against any job description. Uncover missing technical keywords and improve screening call rates."
        canonicalUrl="/ats-checker"
      />
      <div className="max-w-7xl mx-auto">
        <ResumeScanner3D scanning={false} />
      </div>
      <div className="max-w-7xl mx-auto">
        <AtsChecker />
      </div>

      {/* Original Editorial Methodology & Guide for AdSense & Candidate Value */}
      <section className="max-w-5xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 space-y-8 text-slate-700 dark:text-slate-300 shadow-xs">
        <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Technical Methodology &amp; Screening Standards
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            How Modern Engineering ATS Parsers Evaluate Resumes
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Enterprise Applicant Tracking Systems—including Greenhouse, Lever, Ashby, and Workday—parse uploaded PDFs into structured JSON fields before recruiters inspect your profile. Formatting mistakes or isolated skill lists routinely drop qualified developers below initial screening thresholds.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm leading-relaxed">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              1. Contextual Keyword Verification vs Keyword Stuffing
            </h3>
            <p>
              Modern requisition parsers score technical competencies higher when tools appear inside concrete engineering experience bullets alongside action verbs and architecture outcomes (for example: <em>&ldquo;Reduced PostgreSQL p95 query latency by 62% using composite B-Tree indexes and Redis caching&rdquo;</em>) instead of a standalone comma-separated tag block.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              2. Single-Column Text Layer &amp; Reading Order
            </h3>
            <p>
              Multi-column design templates, sidebar skill progress bars, and nested tables frequently scramble PDF text extraction order—merging dates into project descriptions or hiding contact email headers. Standard single-column serif or sans-serif layouts parse reliably across every major ATS.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              3. Role Taxonomy &amp; Title Alignment
            </h3>
            <p>
              Automated relevance scoring inspects the top 25% of your resume for domain alignment with the requisition title (Frontend, Distributed Backend, DevOps/SRE, AI/ML, or Data Engineering). Mirror exact core role syntax accurately without inventing experience.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              4. Client-Side Privacy Architecture
            </h3>
            <p>
              GetJobLink extracts PDF text directly inside your browser memory using PDF.js. Your personal resume text is evaluated locally so sensitive contact details never need to be stored in third-party spam databases.
            </p>
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
            <div className="space-y-1">
              <h4 className="font-bold text-slate-900 dark:text-white">What ATS match score should I target before applying?</h4>
              <p className="text-slate-600 dark:text-slate-400">Aim for 75%+ alignment against the target job description by weaving genuinely held technical skills into your top project and work bullets.</p>
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-slate-900 dark:text-white">Does PDF or DOCX parse better in Greenhouse and Lever?</h4>
              <p className="text-slate-600 dark:text-slate-400">Text-based PDFs (not scanned images) preserve consistent typography for human reviewers while remaining cleanly extractable by ATS text layers.</p>
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-slate-900 dark:text-white">Where can I build an ATS-safe resume from scratch?</h4>
              <p className="text-slate-600 dark:text-slate-400">
                Use our <Link to="/resume" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">ATS Resume Builder</Link> or read the full <Link to="/career-guides/ats-resume-optimization-guide" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">ATS Resume Optimization Guide</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
