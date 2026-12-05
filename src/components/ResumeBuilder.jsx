import { useState, useEffect } from "react";
import {
  FileText,
  Download,
  Eye,
  Edit3,
  Type,
  Briefcase,
  GraduationCap,
  FolderGit2,
  Sparkles,
  Layers,
  Printer,
  Award,
  LogIn,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { trackResumeBuilderUsage } from "../utils/gaAnalytics";

export default function ResumeBuilder() {
  const { currentUser, loginWithGoogle } = useAuth();

  const [template, setTemplate] = useState("classic"); // "classic" or "modern"
  const [pageMode, setPageMode] = useState("single"); // "single" (1-page) or "multi" (2-page)

  const [resumeData, setResumeData] = useState({
    fullName: "ABC XYZ",
    email: "abcxyz@domain.com",
    phone: "+1 (555) 019-2834",
    github: "github.com/abcxyz",
    linkedin: "linkedin.com/in/abcxyz",
    location: "San Francisco, CA",
    summary:
      "Highly motivated Software Engineer specialized in distributed systems, high-throughput microservices, and algorithmic optimizations.",
    education:
      "University of California, Berkeley — B.S. in Computer Science (GPA: 3.85 / 4.0)\nRelevant Coursework: Distributed Systems, Operating Systems, Algorithms, Database Internals",
    experience:
      "Stripe Inc. — Software Engineering Intern (May 2024 - Aug 2024)\n• Architected real-time payment idempotency layer in Go handling 12,000+ RPS with p99 latency < 18ms.\n• Implemented Redis token-bucket rate limiter mitigating DDoS bursts and reducing error rate by 34%.\n\nTechScale Labs — Junior Full Stack Developer (Jun 2023 - Apr 2024)\n• Built responsive web interfaces in React and TypeScript serving 40k+ monthly active users.\n• Migrated legacy monolithic endpoints to event-driven Kafka workers, improving pipeline reliability.",
    projects:
      "Distributed Key-Value Store with Raft Consensus\n• Implemented Raft leader election, log replication, and heartbeat monitoring in Go from scratch.\n• Benchmarked against simulated network partition faults; verified linearizable read/write guarantees.\n\nAI Code Review Agent (Python, FastMCP, AST)\n• Built an automated pull-request reviewer analyzing syntactic AST trees and flagging memory leaks.",
    skills:
      "Languages: Go, Python, TypeScript, Java, C++, SQL\nInfrastructure & Cloud: Docker, Kubernetes, AWS (ECS, S3, RDS), Terraform, Redis, Kafka\nFrameworks: React, Next.js, Node.js, Express, FastAPI, PostgreSQL",
    // Page 2 additional fields (active in multi-page mode)
    additionalExperience:
      "Open Source Contributor — CNCF & Kubernetes Ecosystem (2023 - Present)\n• Authored upstream bug fixes for client-go token refreshes and optimized documentation.\n• Actively review PRs and triage issues across high-traffic cloud-native repositories.",
    certifications:
      "• AWS Certified Solutions Architect – Associate (2024)\n• Certified Kubernetes Administrator (CKA, Linux Foundation 2024)\n• Meta Certified Advanced Front-End Developer",
    leadership:
      "• President, Computer Science Association: Organized 2 Hackathons with 800+ participants.\n• Technical Mentor: Mentored 25+ junior developers through mock algorithmic interviews and system design.",
  });

  // Auto-fill candidate credentials from Google account once signed in
  useEffect(() => {
    if (currentUser) {
      setResumeData((prev) => ({
        ...prev,
        fullName:
          prev.fullName === "ABC XYZ" && currentUser.displayName
            ? currentUser.displayName
            : prev.fullName,
        email:
          prev.email === "abcxyz@domain.com" && currentUser.email
            ? currentUser.email
            : prev.email,
      }));
    }
  }, [currentUser]);

  const handleDownloadText = () => {
    let textOutput = `
${resumeData.fullName.toUpperCase()}
${resumeData.email} | ${resumeData.phone} | ${resumeData.location}
${resumeData.linkedin} | ${resumeData.github}

PROFESSIONAL SUMMARY
====================
${resumeData.summary}

TECHNICAL CORE SKILLS
=====================
${resumeData.skills}

PROFESSIONAL EXPERIENCE
=======================
${resumeData.experience}

KEY ENGINEERING PROJECTS
========================
${resumeData.projects}

EDUCATION
=========
${resumeData.education}
    `.trim();

    if (pageMode === "multi") {
      textOutput += `

==================================================
PAGE 2: EXTENDED TECHNICAL PORTFOLIO & LEADERSHIP
==================================================

ADDITIONAL EXPERIENCE & OPEN SOURCE
===================================
${resumeData.additionalExperience}

CERTIFICATIONS & CREDENTIALS
============================
${resumeData.certifications}

LEADERSHIP & MENTORSHIP
=======================
${resumeData.leadership}
      `.trim();
    }

    const element = document.createElement("a");
    const file = new Blob([textOutput], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = `${resumeData.fullName.replace(/\s+/g, "_")}_${
      pageMode === "multi" ? "2Page_" : ""
    }Resume.txt`;
    document.body.appendChild(element);
    element.click();
    trackResumeBuilderUsage("download_txt");
  };

  const handlePrint = () => {
    trackResumeBuilderUsage("print_pdf");
    window.print();
  };

  // If user is not signed in, show Google Auth required lock screen
  if (!currentUser) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 text-center max-w-2xl mx-auto my-12 shadow-xl transition-colors">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 flex items-center justify-center mx-auto mb-6 text-blue-600 dark:text-blue-400">
          <FileText className="w-8 h-8" />
        </div>
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 mb-4">
          <span>Authentication Required</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mb-3">
          Sign In to Access ATS Resume Builder
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto mb-8 leading-relaxed">
          Create single-page or multi-page technical resumes formatted strictly for Greenhouse,
          Lever, and Workday ATS parsers. Signing in auto-fills your verified Google identity and
          syncs your skills directly with Job Match Intelligence.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2.5 px-6 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition-all active:scale-95"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in with Google</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-10 pt-8 border-t border-slate-100 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-start space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>1-Page & 2-Page ATS Templates</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>Auto-fill Verified Name & Gmail</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>Live PDF & Plain Text ATS Exports</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-100 dark:bg-slate-950 min-h-screen rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col transition-colors">
      {/* BUILDER NAVIGATION MANAGEMENT CONTROL BAR */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                ATS Resume Workspace
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900">
                Google Verified
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Editing as <span className="font-semibold text-slate-700 dark:text-slate-300">{currentUser.displayName || currentUser.email}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
          {/* Page Mode Selector */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setPageMode("single")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                pageMode === "single"
                  ? "bg-white dark:bg-slate-750 text-blue-600 dark:text-blue-400 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              1-Page Compact
            </button>
            <button
              type="button"
              onClick={() => setPageMode("multi")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors flex items-center space-x-1 ${
                pageMode === "multi"
                  ? "bg-white dark:bg-slate-750 text-blue-600 dark:text-blue-400 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2-Page Multi</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center space-x-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-200 font-semibold py-2 px-3.5 rounded-xl text-xs transition-colors border border-slate-200 dark:border-slate-700"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadText}
            className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-xl text-xs transition-colors shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Plain Text</span>
          </button>
        </div>
      </div>

      {/* WORKSPACE MATRIX DIVISION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 items-start flex-1">
        {/* TEMPLATE CHOOSER & FORM EDITOR SYSTEM (LEFT) */}
        <div className="lg:col-span-5 space-y-5">
          {/* TEMPLATE SWITCH PANEL */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 mb-3">
              Choose Layout Profile
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTemplate("classic")}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  template === "classic"
                    ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/40 ring-1 ring-blue-600"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Classic ATS Single-Col
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-400 mt-1">
                  100% parser-safe standard serif/sans index layout.
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTemplate("modern")}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  template === "modern"
                    ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/40 ring-1 ring-blue-600"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Modern Slate Accent
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-400 mt-1">
                  Refined bold tracking headers with clean sidebar grid.
                </span>
              </button>
            </div>
          </div>

          {/* DYNAMIC FORM ENGINE */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 max-h-[72vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center space-x-1.5">
                <Edit3 className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Form Editor ({pageMode === "multi" ? "2-Page Mode Active" : "1-Page Mode"})
                </span>
              </div>
              <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 font-bold">
                Live Synced
              </span>
            </div>

            {/* Core Credentials Input Block */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={resumeData.fullName}
                  onChange={(e) =>
                    setResumeData({ ...resumeData, fullName: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={resumeData.email}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, email: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={resumeData.phone}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    LinkedIn Profile
                  </label>
                  <input
                    type="text"
                    value={resumeData.linkedin}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, linkedin: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    GitHub Link
                  </label>
                  <input
                    type="text"
                    value={resumeData.github}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, github: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={resumeData.location}
                  onChange={(e) =>
                    setResumeData({ ...resumeData, location: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Sub-sections Field Configuration - PAGE 1 */}
              <div className="pt-2 space-y-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Page 1 Core Sections
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                    <Type className="w-3.5 h-3.5 text-slate-400" />
                    <span>Summary</span>
                  </label>
                  <textarea
                    rows={2}
                    value={resumeData.summary}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, summary: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-sans text-[11px]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                    <span>Education Background</span>
                  </label>
                  <textarea
                    rows={2}
                    value={resumeData.education}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, education: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans text-[11px]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    <span>Primary Professional Experience</span>
                  </label>
                  <textarea
                    rows={4}
                    value={resumeData.experience}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, experience: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-mono text-[10px] leading-normal"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                    <FolderGit2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>Key Engineering Projects</span>
                  </label>
                  <textarea
                    rows={4}
                    value={resumeData.projects}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, projects: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-mono text-[10px] leading-normal"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                    <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                    <span>Skills & Tools Optimization Set</span>
                  </label>
                  <textarea
                    rows={3}
                    value={resumeData.skills}
                    onChange={(e) =>
                      setResumeData({ ...resumeData, skills: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-sans text-[11px]"
                  />
                </div>
              </div>

              {/* Sub-sections Field Configuration - PAGE 2 (Multi-Page Mode) */}
              {pageMode === "multi" && (
                <div className="pt-3 space-y-3 border-t-2 border-dashed border-blue-300 dark:border-blue-900">
                  <div className="flex items-center space-x-2 text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Page 2 Sections (Multi-Page Expansion)</span>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                      <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                      <span>Additional Experience & Open Source</span>
                    </label>
                    <textarea
                      rows={3}
                      value={resumeData.additionalExperience}
                      onChange={(e) =>
                        setResumeData({
                          ...resumeData,
                          additionalExperience: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-mono text-[10px] leading-normal"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                      <Award className="w-3.5 h-3.5 text-slate-400" />
                      <span>Certifications & Specialized Credentials</span>
                    </label>
                    <textarea
                      rows={3}
                      value={resumeData.certifications}
                      onChange={(e) =>
                        setResumeData({
                          ...resumeData,
                          certifications: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-sans text-[11px]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 mb-1">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                      <span>Leadership, Mentorship & Publications</span>
                    </label>
                    <textarea
                      rows={3}
                      value={resumeData.leadership}
                      onChange={(e) =>
                        setResumeData({
                          ...resumeData,
                          leadership: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-sans text-[11px]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* HIGH ACCURACY LIVE PREVIEW CANVAS (RIGHT) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs sticky top-6 min-h-[78vh] flex flex-col justify-between">
          {/* TOP CANVAS BANNER METRICS */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-6">
            <div className="flex items-center space-x-1.5">
              <Eye className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Live Render Frame Canvas
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                {pageMode === "multi" ? "2-Page Multi Mode" : "1-Page Compact"}
              </span>
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                A4 ATS Standard
              </span>
            </div>
          </div>

          {/* RENDER DYNAMIC PROFILES SWITCH SYSTEM (Printed Paper Simulation) */}
          <div className="space-y-6">
            {/* PAGE 1 CONTAINER */}
            <div className="bg-white text-slate-950 p-6 sm:p-8 rounded-xl shadow-xs border border-slate-200/80 font-serif text-xs tracking-tight select-text leading-relaxed">
              <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono border-b border-slate-100 pb-2 mb-4">
                <span>PAGE 1 OF {pageMode === "multi" ? "2" : "1"}</span>
                <span>{resumeData.fullName}</span>
              </div>

              {template === "classic" ? (
                /* CLASSIC PROFESSIONAL LAYOUT ENGINE */
                <div className="space-y-4 max-w-[95%] mx-auto font-serif">
                  <div className="text-center space-y-1">
                    <h1 className="text-2xl font-normal tracking-wide text-slate-900 font-sans">
                      {resumeData.fullName || "NAME PLACEHOLDER"}
                    </h1>
                    <div className="text-[11px] text-slate-600 font-sans flex flex-wrap justify-center gap-x-2 gap-y-0.5">
                      {resumeData.email && <span>{resumeData.email}</span>}
                      {resumeData.phone && <span>• {resumeData.phone}</span>}
                      {resumeData.location && <span>• {resumeData.location}</span>}
                    </div>
                    <div className="text-[10px] text-blue-700 font-mono flex flex-wrap justify-center gap-x-2">
                      {resumeData.linkedin && <span>{resumeData.linkedin}</span>}
                      {resumeData.github && <span>{resumeData.github}</span>}
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div>
                      <h2 className="font-sans text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Professional Summary
                      </h2>
                      <p className="text-slate-700 font-sans text-[11px] leading-relaxed">
                        {resumeData.summary}
                      </p>
                    </div>

                    <div>
                      <h2 className="font-sans text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Technical Core Skills
                      </h2>
                      <p className="whitespace-pre-line text-slate-800 font-sans text-[11px]">
                        {resumeData.skills}
                      </p>
                    </div>

                    <div>
                      <h2 className="font-sans text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Professional Experience
                      </h2>
                      <p className="whitespace-pre-line text-slate-700 font-sans text-[11px] leading-normal">
                        {resumeData.experience}
                      </p>
                    </div>

                    <div>
                      <h2 className="font-sans text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Key Engineering Projects
                      </h2>
                      <p className="whitespace-pre-line text-slate-700 font-sans text-[11px] leading-normal">
                        {resumeData.projects}
                      </p>
                    </div>

                    <div>
                      <h2 className="font-sans text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Education
                      </h2>
                      <p className="whitespace-pre-line text-slate-800 font-sans text-[11px]">
                        {resumeData.education}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* MODERN SLATE ACCENT LAYOUT ENGINE */
                <div className="space-y-5 font-sans">
                  <div className="border-l-4 border-slate-800 pl-4 py-1">
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 uppercase">
                      {resumeData.fullName || "NAME PLACEHOLDER"}
                    </h1>
                    <p className="text-[10px] text-slate-500 font-mono mt-1 flex flex-wrap gap-x-3">
                      <span>{resumeData.email}</span>
                      <span>{resumeData.phone}</span>
                      <span>{resumeData.location}</span>
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-slate-700 text-[11px] italic leading-relaxed">
                    {resumeData.summary}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                    <div className="md:col-span-2 space-y-4">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-widest text-slate-800 mb-1 border-b-2 border-slate-200 pb-0.5">
                          Experience Pipeline
                        </h3>
                        <p className="whitespace-pre-line text-slate-600 text-[11px] leading-normal">
                          {resumeData.experience}
                        </p>
                      </div>
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-widest text-slate-800 mb-1 border-b-2 border-slate-200 pb-0.5">
                          Technical Projects
                        </h3>
                        <p className="whitespace-pre-line text-slate-600 text-[11px] leading-normal">
                          {resumeData.projects}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-4 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                      <div>
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Education
                        </h3>
                        <p className="text-slate-600 text-[11px] leading-snug whitespace-pre-line">
                          {resumeData.education}
                        </p>
                      </div>
                      <div>
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Skills Set
                        </h3>
                        <p className="text-slate-600 text-[11px] leading-snug whitespace-pre-line">
                          {resumeData.skills}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* PAGE 2 CONTAINER (VISIBLE IN MULTI-PAGE MODE) */}
            {pageMode === "multi" && (
              <div className="space-y-4">
                {/* Visual Page Break Indicator */}
                <div className="flex items-center space-x-3 text-slate-400 text-[11px] font-mono py-2">
                  <div className="flex-1 h-px bg-slate-300 dark:bg-slate-700 border-t border-dashed border-slate-400" />
                  <span className="bg-slate-200 dark:bg-slate-800 px-3 py-1 rounded-full text-slate-600 dark:text-slate-300 font-bold">
                    A4 Page Break • Page 2
                  </span>
                  <div className="flex-1 h-px bg-slate-300 dark:bg-slate-700 border-t border-dashed border-slate-400" />
                </div>

                <div className="bg-white text-slate-950 p-6 sm:p-8 rounded-xl shadow-xs border border-slate-200/80 font-serif text-xs tracking-tight select-text leading-relaxed">
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono border-b border-slate-100 pb-2 mb-4">
                    <span>PAGE 2 OF 2</span>
                    <span>
                      {resumeData.fullName} • {resumeData.email}
                    </span>
                  </div>

                  <div className="space-y-4 max-w-[95%] mx-auto font-sans">
                    <div>
                      <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Additional Professional Experience & Open Source
                      </h2>
                      <p className="whitespace-pre-line text-slate-700 text-[11px] leading-normal">
                        {resumeData.additionalExperience}
                      </p>
                    </div>

                    <div>
                      <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Certifications & Specialized Credentials
                      </h2>
                      <p className="whitespace-pre-line text-slate-700 text-[11px] leading-normal">
                        {resumeData.certifications}
                      </p>
                    </div>

                    <div>
                      <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-800 pb-0.5 mb-1.5">
                        Engineering Leadership, Mentorship & Publications
                      </h2>
                      <p className="whitespace-pre-line text-slate-700 text-[11px] leading-normal">
                        {resumeData.leadership}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 text-center font-mono flex items-center justify-center space-x-2">
            <span>ATS Format Verified</span>
            <span>•</span>
            <span>Greenhouse / Lever Compliant</span>
            <span>•</span>
            <span>Single & Multi-Page Ready</span>
          </div>
        </div>
      </div>
    </div>
  );
}
