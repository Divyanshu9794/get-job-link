import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Mail,
  Wrench,
  Compass,
  Briefcase,
  MapPin,
  Building2,
  Keyboard,
} from "lucide-react";
import logoImg from "../assets/logo.jpeg";
import { openConsentSettings } from "../utils/consentMode";

export default function Footer() {
  return (
    <footer className="bg-slate-900 dark:bg-slate-950 text-slate-300 mt-16 border-t border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-12">
        {/* Brand Header & Independent Builder Statement */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-12 border-b border-slate-800/80">
          <div className="space-y-2 max-w-xl">
            <Link to="/jobs/india" className="flex items-center space-x-2.5">
              <img
                src={logoImg}
                alt="GetJobLink Logo"
                width="36"
                height="36"
                loading="lazy"
                className="w-9 h-9 object-contain rounded-xl border border-slate-700 shadow-xs"
              />
              <span className="text-xl font-black tracking-tight text-white">
                GetJob<span className="text-blue-400">Link</span>
              </span>
            </Link>
            <p className="text-xs text-slate-300 leading-relaxed">
              Clean daily tech job openings across India and worldwide. 100% direct company application links with free ATS resume score evaluations, role-specific career guides, and zero recruiter spam.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {/* Independent Builder Badge */}
            <div className="inline-flex items-center space-x-2 bg-blue-500/10 border border-blue-500/30 text-blue-300 px-3.5 py-2 rounded-2xl font-semibold">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span>
                Founded independently by{" "}
                <a
                  href="https://linkedin.com/in/divyanshu-singh-3b433119b/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline text-white hover:text-blue-300"
                >
                  Divyanshu Singh
                </a>
              </span>
            </div>

            {/* Social Links */}
            <div className="flex items-center space-x-2">
              <a
                href="https://linkedin.com/in/divyanshu-singh-3b433119b/"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700/60"
                aria-label="LinkedIn"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
              </a>

              <a
                href="https://github.com/Divyanshu9794/get-job-link"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700/60"
                aria-label="GitHub Repository"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
              </a>

              <a
                href="https://x.com/GetJobLink"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700/60"
                aria-label="X (Twitter)"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* 5-Column Rich Navigation Directory */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 pt-12 pb-8">
          {/* Column 1: Free Career Tools */}
          <div className="space-y-3.5">
            <h4 className="text-white font-extrabold text-xs uppercase tracking-wider flex items-center space-x-1.5 pb-1 border-b border-slate-800">
              <Wrench className="w-3.5 h-3.5 text-blue-400" />
              <span>Free Tools</span>
            </h4>
            <ul className="space-y-1 text-xs text-slate-300">
              <li>
                <Link to="/career-companion" className="hover:text-white text-blue-300 font-semibold transition-colors flex items-center min-h-[24px] py-0.5">
                  Career Companion
                </Link>
              </li>
              <li>
                <Link to="/resume" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  ATS Resume Builder
                </Link>
              </li>
              <li>
                <Link to="/ats-checker" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  AI ATS Score Checker
                </Link>
              </li>
              <li>
                <Link to="/typing-speed-test" className="hover:text-white text-blue-300 font-semibold transition-colors flex items-center space-x-1.5 min-h-[24px] py-0.5">
                  <Keyboard className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Typing Speed Test</span>
                </Link>
              </li>
              <li>
                <Link to="/salary-benchmark" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Salary Report 2026
                </Link>
              </li>
              <li>
                <Link to="/career-guides/ats-resume-optimization-guide" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  ATS Resume Guide
                </Link>
              </li>
              <li>
                <Link to="/career-guides/cracking-tech-interviews-dsa-system-design" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Interview Prep Guide
                </Link>
              </li>
              <li>
                <Link to="/hiring-radar" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Hiring Velocity Radar
                </Link>
              </li>
              <li>
                <Link to="/skill-dna" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Skill DNA Profiler
                </Link>
              </li>
              <li>
                <Link to="/project-proof" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Project Proof Portfolio
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Career Roadmaps */}
          <div className="space-y-3.5">
            <h4 className="text-white font-extrabold text-xs uppercase tracking-wider flex items-center space-x-1.5 pb-1 border-b border-slate-800">
              <Compass className="w-3.5 h-3.5 text-blue-400" />
              <span>Career Roadmaps</span>
            </h4>
            <ul className="space-y-1 text-xs text-slate-300">
              <li>
                <Link to="/career-guides/fresher-software-engineer-hiring-guide-2026" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Fresher SDE Roadmap 2026
                </Link>
              </li>
              <li>
                <Link to="/career-guides/react-node-fullstack-developer-career-path" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Full-Stack React &amp; Node
                </Link>
              </li>
              <li>
                <Link to="/career-guides/java-spring-boot-backend-roadmap" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Java &amp; Spring Backend
                </Link>
              </li>
              <li>
                <Link to="/career-guides/cloud-devops-sre-career-roadmap" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Cloud, DevOps &amp; SRE
                </Link>
              </li>
              <li>
                <Link to="/career-guides/remote-tech-jobs-global-application-strategy" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Remote Global Strategy
                </Link>
              </li>
              <li>
                <Link to="/career-guides/off-campus-placement-internship-handbook" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Off-Campus Placements
                </Link>
              </li>
              <li>
                <Link to="/career-guides" className="text-blue-300 hover:text-white transition-colors font-semibold flex items-center min-h-[24px] py-1">
                  &rarr; All 12 Career Guides
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Job Categories */}
          <div className="space-y-3.5">
            <h4 className="text-white font-extrabold text-xs uppercase tracking-wider flex items-center space-x-1.5 pb-1 border-b border-slate-800">
              <Briefcase className="w-3.5 h-3.5 text-blue-400" />
              <span>Job Categories</span>
            </h4>
            <ul className="space-y-1 text-xs text-slate-300">
              <li>
                <Link to="/jobs/remote" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5 font-semibold text-emerald-300">
                  Remote Tech Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/fresher" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Fresher Tech Jobs (0-1 YOE)
                </Link>
              </li>
              <li>
                <Link to="/jobs/software-engineer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Software Engineer Roles
                </Link>
              </li>
              <li>
                <Link to="/jobs/react-developer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  React &amp; Frontend Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/full-stack-developer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Full-Stack Engineer Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/backend-developer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Backend Engineer Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/java-developer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Java &amp; Spring Boot Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/python-developer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Python Developer Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/devops-engineer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  DevOps &amp; SRE Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/data-analyst" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Data Analyst &amp; BI Roles
                </Link>
              </li>
              <li>
                <Link to="/jobs/experienced" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Senior &amp; Experienced (3+ YOE)
                </Link>
              </li>
              <li>
                <Link to="/jobs/internships" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Developer Internships
                </Link>
              </li>
              <li>
                <Link to="/job-drops" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Daily Verified Job Drops
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Jobs by Location */}
          <div className="space-y-3.5">
            <h4 className="text-white font-extrabold text-xs uppercase tracking-wider flex items-center space-x-1.5 pb-1 border-b border-slate-800">
              <MapPin className="w-3.5 h-3.5 text-blue-400" />
              <span>Jobs by Location</span>
            </h4>
            <ul className="space-y-1 text-xs text-slate-300">
              <li>
                <Link to="/jobs/india" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5 font-semibold text-blue-300">
                  India Tech Jobs
                </Link>
              </li>
              <li>
                <Link to="/jobs/bengaluru" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Bengaluru (Bangalore)
                </Link>
              </li>
              <li>
                <Link to="/jobs/hyderabad" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Hyderabad Tech Hub
                </Link>
              </li>
              <li>
                <Link to="/jobs/pune" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Pune IT Parks
                </Link>
              </li>
              <li>
                <Link to="/jobs/delhi-ncr" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Delhi NCR (Gurugram &amp; Noida)
                </Link>
              </li>
              <li>
                <Link to="/jobs/world" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Worldwide &amp; Global Roles
                </Link>
              </li>
              <li>
                <Link to="/companies" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Top Hiring Companies
                </Link>
              </li>
              <li>
                <Link to="/collections" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Curated Job Collections
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 5: Company & Legal */}
          <div className="space-y-3.5">
            <h4 className="text-white font-extrabold text-xs uppercase tracking-wider flex items-center space-x-1.5 pb-1 border-b border-slate-800">
              <Building2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Company &amp; Trust</span>
            </h4>
            <ul className="space-y-1 text-xs text-slate-300">
              <li>
                <Link to="/about" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  About GetJobLink
                </Link>
              </li>
              <li>
                <Link to="/about#meet-the-builder" className="text-blue-300 hover:text-white transition-colors font-medium flex items-center min-h-[24px] py-0.5">
                  Meet the Founder
                </Link>
              </li>
              <li>
                <Link to="/editorial-policy" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Editorial Curation Policy
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Contact &amp; Support Desk
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/disclaimer" className="hover:text-white transition-colors flex items-center min-h-[24px] py-0.5">
                  Zero Fee Disclaimer
                </Link>
              </li>
              <li>
                <Link to="/unsubscribe" className="text-slate-300 hover:text-white transition-colors flex items-center min-h-[24px] py-0.5 text-xs">
                  Unsubscribe / Email Alerts
                </Link>
              </li>
              <li className="pt-2">
                <a
                  href="mailto:getjoblink647@gmail.com"
                  className="inline-flex items-center space-x-1.5 min-h-[24px] py-0.5 text-xs text-blue-300 hover:text-white font-medium"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>getjoblink647@gmail.com</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar with Copyright & Compliance */}
        <div className="border-t border-slate-800/80 mt-8 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-300">
          <div className="flex items-center space-x-2">
            <span>&copy; {new Date().getFullYear()} GetJobLink. Built with editorial independence by{" "}
              <a
                href="https://linkedin.com/in/divyanshu-singh-3b433119b/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white hover:text-blue-300 font-bold transition-colors underline"
              >
                Divyanshu Singh
              </a>
              .
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/privacy-policy" className="text-slate-300 hover:text-white transition-colors inline-flex items-center min-h-[24px] py-0.5">Privacy Policy</Link>
            <span className="text-slate-600" aria-hidden="true">&bull;</span>
            <button
              type="button"
              onClick={openConsentSettings}
              className="text-slate-300 hover:text-white transition-colors inline-flex items-center min-h-[24px] py-0.5 cursor-pointer"
            >
              Cookie Preferences
            </button>
            <span className="text-slate-600" aria-hidden="true">&bull;</span>
            <Link to="/terms-and-conditions" className="text-slate-300 hover:text-white transition-colors inline-flex items-center min-h-[24px] py-0.5">Terms of Use</Link>
            <span className="text-slate-600" aria-hidden="true">&bull;</span>
            <Link to="/editorial-policy" className="text-slate-300 hover:text-white transition-colors inline-flex items-center min-h-[24px] py-0.5">Editorial</Link>
            <span className="text-slate-600" aria-hidden="true">|</span>
            <span className="inline-flex items-center space-x-1.5 text-emerald-300 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>100% Free Direct Company Links</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
