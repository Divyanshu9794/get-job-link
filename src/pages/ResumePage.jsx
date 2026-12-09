import { Link } from "react-router-dom";
import ResumeBuilder from "../components/ResumeBuilder";
import SEO from "../components/SEO";

export default function ResumePage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4 sm:px-6 transition-colors duration-200 space-y-10">
      <SEO
        title="Free ATS Resume Builder for Software Engineers"
        description="Build an ATS-optimized, single-column technical resume formatted specifically for Greenhouse, Lever, and Workday screening parsers. 100% free with instant download."
        canonicalUrl="/resume"
      />
      <div className="max-w-7xl mx-auto">
        <ResumeBuilder />
      </div>

      {/* Original Editorial Resume Architecture Guide */}
      <section className="max-w-5xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 space-y-8 text-slate-700 dark:text-slate-300 shadow-xs">
        <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Engineering Resume Playbook
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Single-Column Resume Architecture for Technical Screening
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Recruiters spend an average of 6–10 seconds scanning a technical resume after an ATS extracts its text. Clean structural hierarchy ensures both automated parsers and engineering hiring managers locate your impact immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs leading-relaxed">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Section Order by Experience</h3>
            <p>
              <strong>Freshers &amp; Interns (0–1 YOE):</strong> Education, Technical Skills, Production Projects (with live URLs), Internships, Open Source/DSA Achievements.
            </p>
            <p>
              <strong>Experienced (2+ YOE):</strong> Work Experience first, Technical Skills grouped by layer, Selected Projects/Architecture, Education.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">The XYZ Impact Bullet Formula</h3>
            <p>
              Structure every experience bullet as: <strong>Accomplished [X metric] as measured by [Y benchmark], by building [Z technical solution]</strong>.
            </p>
            <p className="text-slate-500 dark:text-slate-400 italic">
              Example: &ldquo;Cut API p95 latency from 410ms to 85ms for 40k daily active users by introducing Redis read-through caching and query batching.&rdquo;
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Formatting Pitfalls to Avoid</h3>
            <ul className="list-disc list-inside space-y-1">
              <li>Never embed skill proficiency percentages or star icons.</li>
              <li>Avoid multi-column sidebars that scramble PDF text order.</li>
              <li>Omit headshots, marital status, and full street addresses.</li>
              <li>Keep hyperlinks clickable (GitHub, Portfolio, LinkedIn).</li>
            </ul>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <p className="text-slate-600 dark:text-slate-400">
            Next step: verify your exported resume against a live job description or inspect market salary bands.
          </p>
          <div className="flex flex-wrap gap-3 font-bold">
            <Link to="/ats-checker" className="text-blue-600 dark:text-blue-400 hover:underline">Run ATS Score Check &rarr;</Link>
            <Link to="/salary-benchmark" className="text-blue-600 dark:text-blue-400 hover:underline">2026 Salary Benchmarks &rarr;</Link>
            <Link to="/career-guides" className="text-blue-600 dark:text-blue-400 hover:underline">Read Career Guides &rarr;</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
