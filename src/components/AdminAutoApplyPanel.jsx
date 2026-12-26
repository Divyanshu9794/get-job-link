import { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  Sparkles,
  Upload,
  Save,
  ExternalLink,
  Copy,
  Trash2,
  Plus,
  ShieldCheck,
  Terminal,
  FileText,
  Check,
} from "lucide-react";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractPdfText } from "../utils/pdfExtractor";
import { getApplyUrl } from "../utils/jobClassification";
import {
  AUTO_APPLY_STATUSES,
  buildApplicationPacket,
  detectAtsType,
  extractAutoApplyProfileFromResume,
  normalizeApplyQueueKey,
} from "../utils/autoApplyEngine";

const EMPTY_PROFILE = {
  fullName: "",
  email: "",
  phone: "",
  location: "",
  linkedinUrl: "",
  githubUrl: "",
  portfolioUrl: "",
  experienceYears: "",
  currentCtc: "",
  expectedCtc: "",
  noticePeriod: "",
  workAuth: "",
  resumePath: "",
  skills: [],
};

export default function AdminAutoApplyPanel({ jobs = [] }) {
  const { currentUser, userProfile, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [queue, setQueue] = useState([]);
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    if (!isAdmin || !currentUser?.uid) return;

    const profileRef = doc(db, "users", currentUser.uid, "autoApplyProfile", "default");
    const unsubProfile = onSnapshot(profileRef, (snap) => {
      if (snap.exists()) {
        setProfile({ ...EMPTY_PROFILE, ...snap.data() });
      } else {
        setProfile((prev) => ({
          ...prev,
          fullName: prev.fullName || currentUser.displayName || "",
          email: prev.email || currentUser.email || "",
        }));
      }
    });

    const queueRef = collection(db, "users", currentUser.uid, "autoApplyQueue");
    const unsubQueue = onSnapshot(queueRef, (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => (b.queuedAtMs || 0) - (a.queuedAtMs || 0));
      setQueue(items);
    });

    return () => {
      unsubProfile();
      unsubQueue();
    };
  }, [isAdmin, currentUser]);

  const selectableJobs = useMemo(
    () => (Array.isArray(jobs) ? jobs.filter((j) => getApplyUrl(j) !== "#").slice(0, 120) : []),
    [jobs]
  );

  if (!isAdmin) return null;

  const handleExtractFromSavedResume = () => {
    const rawText = userProfile?.defaultResume?.extractedText || "";
    if (!rawText.trim()) {
      showToast("No saved resume text found. Upload a PDF resume below instead.", "info");
      return;
    }
    const extracted = extractAutoApplyProfileFromResume(rawText, currentUser);
    setProfile((prev) => ({
      ...prev,
      ...Object.fromEntries(
        Object.entries(extracted).filter(([, v]) =>
          Array.isArray(v) ? v.length > 0 : Boolean(v)
        )
      ),
    }));
    showToast("Extracted details from your saved resume! Review and click Save Profile.");
  };

  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const text = await extractPdfText(file);
      if (!text.trim()) {
        showToast("Could not read text from PDF. Make sure it is text-based, not a scanned image.", "error");
        return;
      }
      const extracted = extractAutoApplyProfileFromResume(text, currentUser);
      setProfile((prev) => ({
        ...prev,
        ...Object.fromEntries(
          Object.entries(extracted).filter(([, v]) =>
            Array.isArray(v) ? v.length > 0 : Boolean(v)
          )
        ),
        resumePath: prev.resumePath || file.name,
      }));
      showToast(`Parsed ${file.name}! Review fields and click Save Profile.`);
    } catch (err) {
      showToast(`Resume parse failed: ${err.message}`, "error");
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!currentUser?.uid) return;
    setSaving(true);
    try {
      const ref = doc(db, "users", currentUser.uid, "autoApplyProfile", "default");
      await setDoc(
        ref,
        {
          ...profile,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast("Auto-Apply profile saved privately.");
    } catch (err) {
      showToast(`Save failed: ${err.message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleQueueJob = async () => {
    const job = selectableJobs.find((j) => j.id === selectedJobId);
    if (!job || !currentUser?.uid) return;
    const applyUrl = getApplyUrl(job);
    const key = normalizeApplyQueueKey(applyUrl, job.id);
    try {
      await setDoc(
        doc(db, "users", currentUser.uid, "autoApplyQueue", key),
        {
          jobId: job.id,
          title: job.title || "Software Engineer",
          company: job.company || "Company",
          location: job.location || "",
          applyUrl,
          atsType: detectAtsType(applyUrl),
          status: "queued",
          queuedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSelectedJobId("");
      showToast(`Queued ${job.title} at ${job.company}.`);
    } catch (err) {
      showToast(`Queue failed: ${err.message}`, "error");
    }
  };

  const handleStatusChange = async (itemId, nextStatus) => {
    if (!currentUser?.uid) return;
    await setDoc(
      doc(db, "users", currentUser.uid, "autoApplyQueue", itemId),
      { status: nextStatus, updatedAt: serverTimestamp() },
      { merge: true }
    );
  };

  const handleRemove = async (itemId) => {
    if (!currentUser?.uid) return;
    await deleteDoc(doc(db, "users", currentUser.uid, "autoApplyQueue", itemId));
  };

  const handleCopyPacket = async (item) => {
    const text = buildApplicationPacket({ profile, job: item });
    await navigator.clipboard.writeText(text);
    setCopiedId(item.id);
    showToast("Application packet copied to clipboard!");
    setTimeout(() => setCopiedId(""), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header & Safety Notice */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Admin Auto-Apply Co-Pilot (Resume-Powered)
              </h2>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                Admin Only
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Extracts your details from your resume and queues direct-ATS roles for assisted filling via local Playwright (always pauses for review before Submit — never bypasses CAPTCHAs).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExtractFromSavedResume}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Pull from Saved Resume
            </button>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {parsing ? "Parsing..." : "Upload Resume PDF"}
              <input type="file" accept=".pdf" onChange={handlePdfUpload} className="hidden" disabled={parsing} />
            </label>
          </div>
        </div>
      </div>

      {/* Extracted Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Candidate Answer Bank (Private)
          </h3>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            ["fullName", "Full Name", "Divyanshu Singh"],
            ["email", "Email", "you@example.com"],
            ["phone", "Phone", "+91 XXXXX XXXXX"],
            ["location", "Location", "Bengaluru, India"],
            ["linkedinUrl", "LinkedIn URL", "https://linkedin.com/in/..."],
            ["githubUrl", "GitHub URL", "https://github.com/..."],
            ["portfolioUrl", "Portfolio URL", "https://..."],
            ["experienceYears", "Years of Experience", "2"],
            ["currentCtc", "Current CTC (optional)", ""],
            ["expectedCtc", "Expected CTC (optional)", ""],
            ["noticePeriod", "Notice Period", "Immediate / 30 days"],
            ["resumePath", "Local PDF Path (for Playwright)", "/Users/.../resume.pdf"],
          ].map(([key, label, placeholder]) => (
            <label key={key} className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-400">{label}</span>
              <input
                type="text"
                value={profile[key] || ""}
                onChange={(e) => setProfile((p) => ({ ...p, [key]: e.target.value }))}
                placeholder={placeholder}
                className="w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />
            </label>
          ))}
        </div>

        {Array.isArray(profile.skills) && profile.skills.length > 0 && (
          <div className="pt-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Extracted Skills ({profile.skills.length})
            </span>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {profile.skills.map((s) => (
                <span
                  key={s}
                  className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800 text-[11px] font-semibold"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Queue Manager */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Auto-Apply Queue ({queue.length})
          </h3>
          <div className="flex gap-2">
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white max-w-xs"
            >
              <option value="">Select active job to queue...</option>
              {selectableJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.company} — {j.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleQueueJob}
              disabled={!selectedJobId}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Queue
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {queue.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No jobs queued yet. Select any active listing above to queue it for assisted filling.
            </p>
          ) : (
            queue.map((item) => (
              <div
                key={item.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white truncate">{item.title}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {item.atsType || "generic"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.company} {item.location ? `· ${item.location}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={item.status || "queued"}
                    onChange={(e) => handleStatusChange(item.id, e.target.value)}
                    className="h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                  >
                    {AUTO_APPLY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleCopyPacket(item)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                    title="Copy application packet"
                  >
                    {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <a
                    href={item.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                    title="Open employer career page"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-500 cursor-pointer"
                    title="Remove from queue"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Local Worker Command */}
      <div className="rounded-2xl bg-slate-950 text-slate-200 border border-slate-800 p-4 text-xs flex items-start gap-3">
        <Terminal className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="font-bold text-white">Run Local Assisted Filler (Human-in-the-Loop)</p>
          <code className="block text-[11px] text-cyan-300 break-all">
            node scripts/auto-apply-worker.mjs --uid={currentUser?.uid || "<ADMIN_UID>"} --limit=5
          </code>
          <p className="text-[11px] text-slate-400">
            Requires local Playwright (`npm i -D playwright && npx playwright install chromium`). Always opens a visible browser, fills supported Greenhouse/Lever/Ashby fields, attaches your PDF, and pauses for your review before clicking Submit.
          </p>
        </div>
      </div>
    </div>
  );
}
