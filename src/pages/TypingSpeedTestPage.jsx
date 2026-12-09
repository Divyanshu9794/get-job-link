import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Keyboard,
  RotateCcw,
  Sparkles,
  Trophy,
  CheckCircle2,
  Clock,
  Target,
  Share2,
  Copy,
  Check,
  Zap,
} from "lucide-react";
import SEO from "../components/SEO";
import { useToast } from "../context/ToastContext";

const SAMPLE_TEXTS = [
  "Modern software engineering requires strong asynchronous communication and clean architecture. When building scalable web applications with React and Node.js, decoupling remote server state from ephemeral client UI ensures reliable performance. Engineers who write maintainable code and communicate clearly across distributed teams stand out in competitive hiring rounds.",
  "In distributed systems, eventual consistency and partition tolerance are fundamental tradeoffs. Database indexing using composite B-Tree structures allows high-throughput queries to execute in under five milliseconds. Caching layers backed by Redis neutralize redundant database lookups, while message queues decouple asynchronous background tasks from critical user-facing requests.",
  "Writing clean, readable code is as important as writing efficient algorithms. In technical interviews, candidates are evaluated on problem-solving structure, edge case handling, and time complexity analysis. Explaining your thought process out loud before typing any solution demonstrates senior architectural maturity and collaborative engineering readiness.",
  "Applicant tracking systems parse resume text into structured candidate profiles. Quantifying engineering impact with concrete metrics, such as reducing query latency by forty percent or automating continuous integration workflows, directly improves interview invitation rates across tier-one product firms and international tech startups.",
  "Full-stack developers in 2026 operate across type-safe frontends, containerized microservices, and automated continuous deployment pipelines. Maintaining high keyboard typing velocity and fluent terminal navigation accelerates daily programming productivity, allowing engineers to focus on high-leverage architectural decisions.",
];

export default function TypingSpeedTestPage() {
  const { showToast } = useToast();
  const [selectedDuration, setSelectedDuration] = useState(60); // 30, 60, 120 seconds
  const [timeLeft, setTimeLeft] = useState(60);
  const [textIndex, setTextIndex] = useState(0);
  const [targetText, setTargetText] = useState(SAMPLE_TEXTS[0]);
  const [userInput, setUserInput] = useState("");
  const [isActive, setIsActive] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef(null);
  const timerRef = useRef(null);

  // Initialize new test
  const resetTest = (duration = selectedDuration) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSelectedDuration(duration);
    setTimeLeft(duration);
    setUserInput("");
    setIsActive(false);
    setIsFinished(false);
    const nextIndex = (textIndex + 1) % SAMPLE_TEXTS.length;
    setTextIndex(nextIndex);
    setTargetText(SAMPLE_TEXTS[nextIndex]);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Timer countdown
  useEffect(() => {
    if (isActive && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsFinished(true);
            setIsActive(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [isActive, timeLeft]);

  // Handle typing input
  const handleInputChange = (e) => {
    if (isFinished) return;
    const value = e.target.value;

    if (!isActive && value.length === 1) {
      setIsActive(true);
    }

    setUserInput(value);

    // If user finished typing the full target text
    if (value.length >= targetText.length) {
      setIsFinished(true);
      setIsActive(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  // Calculate stats
  const timeElapsed = selectedDuration - timeLeft;
  const minutesElapsed = Math.max(timeElapsed / 60, 0.01);

  // Character-level metrics
  let correctChars = 0;
  let incorrectChars = 0;
  for (let i = 0; i < userInput.length; i++) {
    if (userInput[i] === targetText[i]) {
      correctChars++;
    } else {
      incorrectChars++;
    }
  }

  const netWpm = Math.max(0, Math.round(correctChars / 5 / minutesElapsed)) || 0;
  const accuracy = userInput.length > 0 ? Math.round((correctChars / userInput.length) * 100) : 100;

  // Rank / Tier
  const getTypingBadge = (wpm) => {
    if (wpm >= 80) return { label: "Godspeed Typist ⚡", color: "text-amber-500", desc: "Top 2% typist globally. Exceptional terminal & coding speed." };
    if (wpm >= 65) return { label: "Senior Engineer Speed 🚀", color: "text-purple-600 dark:text-purple-400", desc: "Well above industry average. Fluid coding & communication velocity." };
    if (wpm >= 45) return { label: "Fluent Professional Typist ✨", color: "text-blue-600 dark:text-blue-400", desc: "Solid professional typing pace for tech candidates." };
    return { label: "Steady Typist 📈", color: "text-emerald-600 dark:text-emerald-400", desc: "Good foundation! Daily 5-minute practice will unlock 50+ WPM." };
  };

  const badge = getTypingBadge(netWpm);

  const handleShareResult = async () => {
    const shareText = `🚀 I just tested my typing speed on GetJobLink: ${netWpm} WPM with ${accuracy}% accuracy! Test your developer typing velocity here: https://getjoblink.in/typing-speed-test`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      showToast("Test result copied to clipboard! Ready to share.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <SEO
        title="Free Typing Speed Test for Developers & Tech Candidates (WPM & Accuracy)"
        description="Test your Words Per Minute (WPM) and typing accuracy with technical software engineering texts. Free, instant, zero ads, and mobile-friendly."
        canonicalUrl="/typing-speed-test"
      />

      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-3 py-1 rounded-full uppercase tracking-wider">
          <Keyboard className="w-3.5 h-3.5" />
          <span>Interactive Career Tool</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
          Typing Speed Test for Developers
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Benchmark your keyboard velocity with real-world software engineering terminology, system design patterns, and coding interview prompts.
        </p>
      </div>

      {/* Live Metrics Dashboard */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-center space-x-1 text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
            <Clock className="w-3.5 h-3.5 text-blue-500" />
            <span>Time Left</span>
          </div>
          <span className="text-3xl font-black text-slate-900 dark:text-white font-mono">
            {timeLeft}s
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-center space-x-1 text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Speed (WPM)</span>
          </div>
          <span className="text-3xl font-black text-blue-600 dark:text-blue-400 font-mono">
            {netWpm}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-center space-x-1 text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
            <Target className="w-3.5 h-3.5 text-emerald-500" />
            <span>Accuracy</span>
          </div>
          <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {accuracy}%
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-center space-x-1 text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-purple-500" />
            <span>Chars</span>
          </div>
          <span className="text-3xl font-black text-slate-700 dark:text-slate-300 font-mono">
            {correctChars}
            <span className="text-xs text-rose-500 font-normal">/{incorrectChars}</span>
          </span>
        </div>
      </div>

      {/* Test Arena Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Duration Selectors & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-1.5">
            <span className="text-xs font-bold text-slate-400 mr-1">Duration:</span>
            {[30, 60, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => resetTest(sec)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedDuration === sec && !isActive
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => resetTest()}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart Test</span>
          </button>
        </div>

        {/* Target Text Box */}
        <div className="p-5 sm:p-6 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800 font-mono text-sm sm:text-base leading-relaxed tracking-wide select-none min-h-[140px]">
          {targetText.split("").map((char, index) => {
            let color = "text-slate-400 dark:text-slate-500";
            let bg = "";

            if (index < userInput.length) {
              if (userInput[index] === char) {
                color = "text-emerald-600 dark:text-emerald-400 font-bold";
              } else {
                color = "text-rose-600 dark:text-rose-400 font-bold underline";
                bg = "bg-rose-100 dark:bg-rose-950/50";
              }
            } else if (index === userInput.length) {
              // Current cursor position
              bg = "bg-blue-500/20 text-blue-600 dark:text-blue-400 underline decoration-blue-500 font-bold";
            }

            return (
              <span key={index} className={`${color} ${bg} rounded-xs transition-colors`}>
                {char}
              </span>
            );
          })}
        </div>

        {/* Input Area */}
        <div>
          <textarea
            ref={inputRef}
            disabled={isFinished}
            value={userInput}
            onChange={handleInputChange}
            placeholder={isActive ? "Keep typing..." : "Start typing here to begin the speed test..."}
            rows={3}
            className="w-full p-4 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white font-mono text-sm sm:text-base focus:outline-hidden focus:border-blue-600 dark:focus:border-blue-500 transition-colors shadow-inner"
          />
        </div>

        {/* Completed Score Dialog */}
        {isFinished && (
          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 rounded-2xl p-6 text-center space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md">
              <Trophy className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <span className={`text-sm font-black uppercase tracking-wider ${badge.color}`}>
                {badge.label}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {netWpm} WPM • {accuracy}% Accuracy
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                {badge.desc}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => resetTest()}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors inline-flex items-center space-x-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Test Again</span>
              </button>

              <button
                type="button"
                onClick={handleShareResult}
                className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors inline-flex items-center space-x-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied!" : "Copy Result"}</span>
              </button>

              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  `🚀 I just tested my typing speed on GetJobLink: ${netWpm} WPM with ${accuracy}% accuracy! Test your developer typing velocity here: https://getjoblink.in/typing-speed-test`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors inline-flex items-center space-x-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share on X</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Educational Guide on Typing Speed for Developers */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 text-xs text-slate-600 dark:text-slate-400 leading-relaxed shadow-xs">
        <div className="space-y-1">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">
            Why Typing Speed Matters for Software Engineers in 2026
          </h2>
          <p>
            While programming involves deep problem formulation and system design, keyboard velocity directly affects flow state.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Flow State &amp; Focus</h3>
            <p>
              When typing speed exceeds 60 WPM, translating mental code architecture into editor buffers becomes seamless, avoiding distraction while coding.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Asynchronous Remote Teams</h3>
            <p>
              In modern distributed teams, rapid, articulate written proposals (RFCs), pull requests, and Slack documentation represent executive visibility.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Coding Interview Rounds</h3>
            <p>
              45-minute live technical interviews leave little margin for typos. Fast, confident keyboard navigation ensures more time for test cases and edge checks.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Developer WPM Benchmarks &amp; Practice Methodology
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <span className="font-bold text-slate-900 dark:text-white block">40–55 WPM (Baseline)</span>
              <p>Sufficient for general notes, though frequent backspacing slows down timed HackerRank/CodeSignal assessments and live pair-programming rounds.</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-slate-900 dark:text-white block">65–85 WPM (Production Target)</span>
              <p>The sweet spot for senior engineers: fast enough to match thought speed during RFC writing, pull request reviews, and whiteboard coding at 96%+ accuracy.</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-slate-900 dark:text-white block">Accuracy Over Raw Speed</span>
              <p>In software engineering, missing one semicolon, bracket, or operator costs far more time than typing 10 WPM slower. Prioritize 97%+ clean keystrokes first.</p>
            </div>
          </div>
        </div>

        {/* CTA Banner */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Ready to benchmark your software resume?
            </h3>
            <p className="text-[11px] text-slate-500">
              Check how modern ATS scanners score your technical keywords against real job postings.
            </p>
          </div>

          <Link
            to="/ats-checker"
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shrink-0 shadow-xs flex items-center space-x-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Evaluate Resume ATS Score</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
