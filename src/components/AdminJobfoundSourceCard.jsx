import { useState, useEffect, useCallback } from "react";
import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  query,
  orderBy,
  limit,
  where,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import {
  Globe,
  RotateCcw,
  Activity,
  Settings,
  History,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Power,
  ShieldCheck,
  X,
  Clock,
  Link2,
  Upload,
  ExternalLink,
} from "lucide-react";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { isJobDuplicate } from "../utils/jobFetchEngine";
import { normalizeJobfoundPayload } from "../utils/jobfoundClientHelper";
import { isJoboPayload, normalizeJoboPayload } from "../utils/joboClientHelper";
import { clearSharedJobsCache } from "../utils/sharedJobsService";

const CLOUD_FN_URL =
  import.meta.env?.VITE_JOBFOUND_FUNCTION_URL ||
  "https://us-central1-get-job-link.cloudfunctions.net/jobfoundAdminAction";

const DEFAULT_SOURCE_STATE = {
  sourceId: "jobfound",
  sourceName: "Jobfound",
  apiEndpoint: "https://jobfound.org/api/jobs",
  enabled: true,
  scheduleIntervalHours: 6,
  pageLimit: 50,
  maxPages: 2,
  maxJobsPerRun: 50,
  countryFilter: "",
  domainFilter: "Software Engineer",
  autoPublishVerified: false,
  lastStatus: "active",
  lastSuccessfulFetchAt: null,
  lastAttemptedFetchAt: null,
  lastFetchedCount: 0,
  lastNewCount: 0,
  lastDuplicatesSkipped: 0,
  lastInvalidRejected: 0,
  lastPendingCount: 0,
  lastPublishedCount: 0,
  lastError: null,
};

function formatDateTime(val) {
  if (!val) return "Never";
  const d = typeof val?.toDate === "function" ? val.toDate() : new Date(val);
  if (isNaN(d.getTime())) return "Never";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminJobfoundSourceCard({ existingJobs = [], onStagingUpdated, onJobPublished }) {
  const { currentUser, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [sourceState, setSourceState] = useState(DEFAULT_SOURCE_STATE);
  const [pendingCount, setPendingCount] = useState(0);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState("");
  const [connectionResult, setConnectionResult] = useState(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [rawJsonInput, setRawJsonInput] = useState("");
  const [backendMissingNotice, setBackendMissingNotice] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const [settingsForm, setSettingsForm] = useState(DEFAULT_SOURCE_STATE);

  const callBackendEndpoint = useCallback(
    async (action, payload = {}) => {
      if (!currentUser || !isAdmin) {
        throw new Error("Administrator authentication required.");
      }
      const token = await currentUser.getIdToken();
      const isLocal =
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

      const endpoints = isLocal ? ["/api/jobfound", CLOUD_FN_URL] : [CLOUD_FN_URL];
      let lastErr;

      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ action, ...payload }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || `HTTP ${res.status}`);
          }
          return { via: endpoint.startsWith("/api/") ? "dev_middleware" : "cloud_function", data };
        } catch (err) {
          lastErr = err;
        }
      }

      const rawMsg = lastErr?.message || "";
      if (/failed to fetch|networkerror|load failed/i.test(rawMsg)) {
        setBackendMissingNotice(true);
        const helpful = new Error(
          "Cloud Function jobfoundAdminAction is not deployed (Firebase Spark plan). Use 'Import JSON' below, local 'npm run dev', or deploy Cloud Functions on Blaze."
        );
        helpful.isBackendNotDeployed = true;
        throw helpful;
      }
      throw lastErr || new Error("Jobfound backend endpoint unreachable.");
    },
    [currentUser, isAdmin]
  );

  const loadSourceFromFirestore = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [srcSnap, pendingSnap, logsSnap] = await Promise.all([
        getDoc(doc(db, "job_sources", "jobfound")),
        getDocs(query(collection(db, "staging_jobs"), where("sourceId", "==", "jobfound"))),
        getDocs(query(collection(db, "job_fetch_logs"), orderBy("startTime", "desc"), limit(20))),
      ]);

      const merged = {
        ...DEFAULT_SOURCE_STATE,
        ...(srcSnap.exists() ? srcSnap.data() : {}),
      };
      setSourceState(merged);
      setSettingsForm(merged);
      setPendingCount(pendingSnap.size);
      setLogs(
        logsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((l) => l.sourceId === "jobfound")
      );
    } catch (err) {
      console.warn("Could not load Jobfound state from Firestore:", err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  const persistNormalizedBatchToFirestore = useCallback(
    async ({ totalFetched = 0, validCandidates = [], rejectedSamples = [], trigger = "manual", startedAt }) => {
      const existingStagedSnap = await getDocs(collection(db, "staging_jobs"));
      const existingStaged = existingStagedSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      let newlyDiscovered = 0;
      let duplicatesSkipped = 0;
      let pendingApproval = 0;
      let published = 0;
      const duplicateSamples = [];
      const newStagingItems = [];

      const batch = writeBatch(db);
      for (const cand of validCandidates) {
        if (newlyDiscovered >= Number(sourceState.maxJobsPerRun || 50)) break;
        const dup =
          isJobDuplicate(cand, existingJobs) ||
          isJobDuplicate(cand, existingStaged) ||
          isJobDuplicate(cand, newStagingItems);

        if (dup) {
          duplicatesSkipped++;
          if (duplicateSamples.length < 25) {
            duplicateSamples.push({ title: cand.title, company: cand.company, signal: "cross_source_match" });
          }
          continue;
        }

        newlyDiscovered++;
        const shouldPublish = Boolean(sourceState.autoPublishVerified) && !cand.uncertain;
        const cleanDoc = { ...cand };
        delete cleanDoc.uncertain;
        const safeDocId = String(
          cleanDoc.externalId ||
            cleanDoc.id ||
            cleanDoc.sourceJobId ||
            `${cleanDoc.source || "import"}_${Date.now()}_${newlyDiscovered}`
        ).replace(/[^a-zA-Z0-9_-]/g, "_");
        cleanDoc.externalId = safeDocId;

        if (shouldPublish) {
          batch.set(
            doc(db, "jobs", safeDocId),
            {
              ...cleanDoc,
              status: "active",
              jobStatus: "active",
              publishedVia: cleanDoc.source === "jobo" ? "jobo_verified_auto" : "jobfound_verified_auto",
            },
            { merge: true }
          );
          published++;
        } else {
          batch.set(
            doc(db, "staging_jobs", safeDocId),
            {
              ...cleanDoc,
              status: "pending_approval",
              jobStatus: "pending_approval",
            },
            { merge: true }
          );
          newStagingItems.push(cleanDoc);
          pendingApproval++;
        }
      }

      const executionId = `jf_${Date.now()}`;
      const endedAt = new Date().toISOString();
      const logEntry = {
        sourceName: "Jobfound",
        sourceId: "jobfound",
        executionId,
        trigger,
        startTime: startedAt || endedAt,
        endTime: endedAt,
        totalFetched,
        successfullyProcessed: newlyDiscovered,
        newlyDiscovered,
        duplicatesSkipped,
        invalidRejected: rejectedSamples.length,
        pendingApproval,
        published,
        failedRecords: 0,
        errorDetails: null,
        rejectedSamples: rejectedSamples.slice(0, 25),
        duplicateSamples,
        status: "success",
      };

      batch.set(doc(db, "job_fetch_logs", executionId), logEntry);
      batch.set(
        doc(db, "job_sources", "jobfound"),
        {
          ...sourceState,
          lastAttemptedFetchAt: startedAt || endedAt,
          lastSuccessfulFetchAt: endedAt,
          lastStatus: "active",
          lastError: null,
          lastFetchedCount: totalFetched,
          lastNewCount: newlyDiscovered,
          lastDuplicatesSkipped: duplicatesSkipped,
          lastInvalidRejected: rejectedSamples.length,
          lastPendingCount: pendingApproval,
          lastPublishedCount: published,
        },
        { merge: true }
      );

      await batch.commit();
      setBackendMissingNotice(false);
      await loadSourceFromFirestore();
      if (onStagingUpdated) onStagingUpdated(newStagingItems);
      if (published > 0) {
        clearSharedJobsCache();
        if (onJobPublished) onJobPublished();
      }

      return { totalFetched, newlyDiscovered, duplicatesSkipped, pendingApproval, published };
    },
    [existingJobs, loadSourceFromFirestore, onJobPublished, onStagingUpdated, sourceState]
  );

  useEffect(() => {
    loadSourceFromFirestore();
  }, [loadSourceFromFirestore]);

  if (!isAdmin) return null;

  const handleTestConnection = async () => {
    setBusyAction("test");
    setConnectionResult(null);
    try {
      const { data } = await callBackendEndpoint("testConnection");
      setConnectionResult(data);
      showToast(`Jobfound API healthy (${data.totalAvailable?.toLocaleString?.() || 0} available roles, ${data.latencyMs}ms)`);
    } catch (err) {
      setConnectionResult({ ok: false, error: err.message });
      showToast(`Connection check failed: ${err.message}`, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleToggleEnabled = async () => {
    const nextEnabled = !sourceState.enabled;
    setBusyAction("toggle");
    try {
      await setDoc(
        doc(db, "job_sources", "jobfound"),
        {
          ...sourceState,
          enabled: nextEnabled,
          lastStatus: nextEnabled ? "active" : "disabled",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSourceState((prev) => ({
        ...prev,
        enabled: nextEnabled,
        lastStatus: nextEnabled ? "active" : "disabled",
      }));
      showToast(`Jobfound source ${nextEnabled ? "enabled" : "disabled"}.`);
    } catch (err) {
      showToast(`Could not update status: ${err.message}`, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setBusyAction("settings");
    try {
      const sanitized = {
        enabled: Boolean(settingsForm.enabled),
        scheduleIntervalHours: Math.min(24, Math.max(1, Number(settingsForm.scheduleIntervalHours) || 6)),
        pageLimit: Math.min(100, Math.max(5, Number(settingsForm.pageLimit) || 50)),
        maxPages: Math.min(5, Math.max(1, Number(settingsForm.maxPages) || 2)),
        maxJobsPerRun: Math.min(200, Math.max(5, Number(settingsForm.maxJobsPerRun) || 50)),
        countryFilter: String(settingsForm.countryFilter || "").trim(),
        domainFilter: String(settingsForm.domainFilter || "Software Engineer").trim(),
        autoPublishVerified: Boolean(settingsForm.autoPublishVerified),
      };

      await setDoc(
        doc(db, "job_sources", "jobfound"),
        {
          ...sourceState,
          ...sanitized,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setSourceState((prev) => ({ ...prev, ...sanitized }));
      setSettingsOpen(false);
      showToast("Jobfound fetch settings saved.");
    } catch (err) {
      showToast(`Failed saving settings: ${err.message}`, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleFetchNow = async () => {
    if (!sourceState.enabled) {
      showToast("Enable Jobfound before triggering a fetch.", "info");
      return;
    }
    setBusyAction("fetch");
    const startedAt = new Date().toISOString();

    try {
      // 1. Try Cloud Function first in production (or Vite server middleware on localhost)
      let response;
      try {
        response = await callBackendEndpoint("fetchNow", { configOverrides: sourceState });
      } catch (cfErr) {
        // Fallback specifically for localhost Vite dev middleware (`fetchPreview`)
        const isLocal =
          typeof window !== "undefined" &&
          (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
        if (!isLocal) throw cfErr;
        response = await callBackendEndpoint("fetchPreview", { config: sourceState });
      }

      if (response.via === "cloud_function" && response.data) {
        const resData = response.data;
        if (resData.skipped) {
          showToast(`Fetch skipped: ${resData.reason}`, "info");
        } else {
          showToast(
            `Jobfound synced: ${resData.newlyDiscovered} new, ${resData.duplicatesSkipped} duplicates, ${resData.invalidRejected} rejected.`
          );
        }
        await loadSourceFromFirestore();
        if (onStagingUpdated) onStagingUpdated();
        if (resData.published > 0 && onJobPublished) onJobPublished();
        return;
      }

      // Local Vite server middleware returns sanitized validated preview candidates -> persist safely to Firestore
      const { totalFetched = 0, validCandidates = [], rejectedSamples = [] } = response.data || {};
      const resSummary = await persistNormalizedBatchToFirestore({
        totalFetched,
        validCandidates,
        rejectedSamples,
        trigger: "manual",
        startedAt,
      });
      showToast(
        `Jobfound fetched ${resSummary.totalFetched}: ${resSummary.newlyDiscovered} new (${resSummary.pendingApproval} pending approval, ${resSummary.duplicatesSkipped} duplicates).`
      );
    } catch (err) {
      if (!err?.isBackendNotDeployed) {
        await setDoc(
          doc(db, "job_sources", "jobfound"),
          {
            lastAttemptedFetchAt: startedAt,
            lastStatus: "error",
            lastError: err.message,
          },
          { merge: true }
        ).catch(() => {});
        setSourceState((prev) => ({
          ...prev,
          lastAttemptedFetchAt: startedAt,
          lastStatus: "error",
          lastError: err.message,
        }));
      } else {
        setImportOpen(true);
      }
      showToast(`Jobfound fetch info: ${err.message}`, "info");
    } finally {
      setBusyAction("");
    }
  };

  const handleImportJsonSubmit = async (e) => {
    e.preventDefault();
    if (!rawJsonInput.trim()) {
      showToast("Paste the JSON payload from https://jobfound.org/api/jobs first.", "error");
      return;
    }
    setBusyAction("import");
    const startedAt = new Date().toISOString();
    try {
      const parsed = JSON.parse(rawJsonInput.trim());
      const usingJobo = isJoboPayload(parsed);
      const { totalFetched, validCandidates, rejectedSamples } = usingJobo
        ? normalizeJoboPayload(parsed, startedAt)
        : normalizeJobfoundPayload(parsed, startedAt);
      const resSummary = await persistNormalizedBatchToFirestore({
        totalFetched,
        validCandidates,
        rejectedSamples,
        trigger: usingJobo ? "manual_jobo_json_import" : "manual_json_import",
        startedAt,
      });
      setRawJsonInput("");
      setImportOpen(false);
      showToast(
        `Imported ${resSummary.totalFetched} ${usingJobo ? "Jobo" : "Jobfound"} records: ${resSummary.newlyDiscovered} new (${resSummary.pendingApproval} pending approval, ${resSummary.duplicatesSkipped} duplicates).`
      );
    } catch (err) {
      showToast(`Import failed: ${err.message}`, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleClearError = async () => {
    await setDoc(
      doc(db, "job_sources", "jobfound"),
      { lastStatus: sourceState.enabled ? "active" : "disabled", lastError: null },
      { merge: true }
    ).catch(() => {});
    setSourceState((prev) => ({
      ...prev,
      lastStatus: prev.enabled ? "active" : "disabled",
      lastError: null,
    }));
    setBackendMissingNotice(false);
  };

  const handleVerifyLinks = async () => {
    setBusyAction("verify");
    try {
      const { data } = await callBackendEndpoint("verifyLinks");
      showToast(
        `Verified ${data.checked} Jobfound links: ${data.active} active, ${data.expired} expired, ${data.temporaryErrors} temporary errors.`
      );
      if (data.expired > 0 && onJobPublished) onJobPublished();
    } catch (err) {
      showToast(`Link verification unavailable: ${err.message}`, "info");
    } finally {
      setBusyAction("");
    }
  };

  const isTransientBackendMiss =
    sourceState.lastError && /failed to fetch/i.test(sourceState.lastError);

  const effectiveStatus = !sourceState.enabled
    ? "Disabled"
    : sourceState.lastStatus === "error" && !isTransientBackendMiss
    ? "Error"
    : "Active";

  const statusBadgeClass =
    effectiveStatus === "Active"
      ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
      : effectiveStatus === "Disabled"
      ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
      : "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800";

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-5">
      {/* Source Header & Primary Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              <Globe className="w-3.5 h-3.5" />
              <span>External Job Source</span>
            </span>
            <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadgeClass}`}>
              {effectiveStatus === "Active" ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : effectiveStatus === "Error" ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              <span>{effectiveStatus}</span>
            </span>
            <span className="inline-flex items-center space-x-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <Clock className="w-3.5 h-3.5" />
              <span>Every {sourceState.scheduleIntervalHours || 6}h schedule</span>
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">Jobfound</h3>
            <code className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg">
              {sourceState.apiEndpoint}
            </code>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleEnabled}
            disabled={Boolean(busyAction)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Power className="w-3.5 h-3.5" />
            <span>{sourceState.enabled ? "Disable" : "Enable"}</span>
          </button>

          <button
            type="button"
            onClick={handleTestConnection}
            disabled={Boolean(busyAction)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Activity className={`w-3.5 h-3.5 ${busyAction === "test" ? "animate-pulse text-blue-600" : ""}`} />
            <span>{busyAction === "test" ? "Testing..." : "Test Connection"}</span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            <span>Fetch History ({logs.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsForm(sourceState);
              setSettingsOpen(true);
            }}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Configure</span>
          </button>

          <button
            type="button"
            onClick={handleVerifyLinks}
            disabled={Boolean(busyAction)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            title="Check HTTP status and expiry on imported Jobfound roles"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{busyAction === "verify" ? "Verifying..." : "Verify Links"}</span>
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            disabled={Boolean(busyAction) || !sourceState.enabled}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold transition-colors"
            title="Import live JSON directly from jobfound.org/api/jobs without Cloud Functions"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>

          <button
            type="button"
            onClick={handleFetchNow}
            disabled={Boolean(busyAction) || !sourceState.enabled}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${busyAction === "fetch" ? "animate-spin" : ""}`} />
            <span>{busyAction === "fetch" ? "Fetching Jobfound..." : "Fetch Now"}</span>
          </button>
        </div>
      </div>

      {/* Telemetry Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs">
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">Last Success</div>
          <div className="font-bold text-slate-900 dark:text-white mt-0.5">
            {loading ? "..." : formatDateTime(sourceState.lastSuccessfulFetchAt)}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">Last Attempt</div>
          <div className="font-bold text-slate-900 dark:text-white mt-0.5">
            {loading ? "..." : formatDateTime(sourceState.lastAttemptedFetchAt)}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">Fetched</div>
          <div className="font-black text-slate-900 dark:text-white text-base mt-0.5">
            {sourceState.lastFetchedCount || 0}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">New Found</div>
          <div className="font-black text-blue-600 dark:text-blue-400 text-base mt-0.5">
            {sourceState.lastNewCount || 0}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">Duplicates</div>
          <div className="font-black text-amber-600 dark:text-amber-400 text-base mt-0.5">
            {sourceState.lastDuplicatesSkipped || 0}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">Rejected</div>
          <div className="font-black text-rose-600 dark:text-rose-400 text-base mt-0.5">
            {sourceState.lastInvalidRejected || 0}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">Pending</div>
          <div className="font-black text-indigo-600 dark:text-indigo-400 text-base mt-0.5">
            {pendingCount}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400 font-medium">Published</div>
          <div className="font-black text-emerald-600 dark:text-emerald-400 text-base mt-0.5">
            {sourceState.lastPublishedCount || 0}
          </div>
        </div>
      </div>

      {/* Connection Test Feedback or Last Error */}
      {connectionResult && (
        <div
          className={`p-3 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
            connectionResult.ok
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
              : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
          }`}
        >
          {connectionResult.ok ? (
            <span>
              Connected cleanly in <strong>{connectionResult.latencyMs}ms</strong> • API reports{" "}
              <strong>{connectionResult.totalAvailable?.toLocaleString?.()}</strong> jobs • Latest sample:{" "}
              <em>{connectionResult.sampleTitle}</em>
            </span>
          ) : (
            <span>Connection test failed: {connectionResult.error}</span>
          )}
        </div>
      )}

      {(backendMissingNotice || (sourceState.lastError && /failed to fetch/i.test(sourceState.lastError))) && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-bold">
              Server Cloud Function Not Deployed Yet (Firebase Spark Plan)
            </div>
            <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
              <code>jobfound.org/api/jobs</code> blocks direct browser CORS requests, and{" "}
              <code>jobfoundAdminAction</code> Cloud Function requires the Blaze plan to deploy. You can immediately use{" "}
              <strong>Import JSON</strong> right here, run local <code>npm run dev</code>, or automate 6-hour syncing via GitHub Actions (<code>npm run sync:jobfound</code>).
            </p>
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              Open JSON Importer
            </button>
            <button
              type="button"
              onClick={handleClearError}
              className="px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 font-bold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {sourceState.lastError && !/failed to fetch/i.test(sourceState.lastError) && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Last Error:</strong> {sourceState.lastError}
            </span>
          </div>
          <button type="button" onClick={handleClearError} className="font-bold underline shrink-0">
            Clear
          </button>
        </div>
      )}

      {/* Spark-Plan JSON Importer Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleImportJsonSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Import Live Jobfound API JSON
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Runs the full normalization, validation, XSS sanitization, and cross-source dedup pipeline into Pending Approval
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                1. Open the live JSON feed &rarr; Copy all (<code>Cmd+A, Cmd+C</code>) &rarr; Paste below (or trigger{" "}
                <a
                  href="https://github.com/Divyanshu9794/get-job-link/actions/workflows/sync-jobfound.yml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 dark:text-indigo-400 font-bold underline"
                >
                  GitHub Actions Sync
                </a>
                ):
              </span>
              <a
                href={`https://jobfound.org/api/jobs?limit=${sourceState.pageLimit || 50}${sourceState.countryFilter ? `&country=${encodeURIComponent(sourceState.countryFilter)}` : ""}${sourceState.domainFilter && sourceState.domainFilter !== "all" ? `&domain=${encodeURIComponent(sourceState.domainFilter)}` : ""}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1 text-blue-600 dark:text-blue-400 font-bold hover:underline"
              >
                <span>Open Jobfound API Feed</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <textarea
              rows={8}
              value={rawJsonInput}
              onChange={(e) => setRawJsonInput(e.target.value)}
              placeholder='Paste JSON response from https://jobfound.org/api/jobs (starts with {"jobs":[...]})'
              className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-white"
            />

            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer hover:text-blue-600">
                <span>Or upload .json file</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={async (ev) => {
                    const f = ev.target.files?.[0];
                    if (f) setRawJsonInput(await f.text());
                  }}
                />
              </label>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === "import"}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  {busyAction === "import" ? "Importing..." : "Validate & Stage Jobs"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Fetch History & Rejection/Duplicate Inspector Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Jobfound Fetch Execution History
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recent runs, processing counts, and rejected/duplicate audit samples
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHistoryOpen(false);
                  setSelectedLog(null);
                }}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {logs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  No Jobfound fetch executions recorded yet. Click &ldquo;Fetch Now&rdquo; to trigger your first run.
                </p>
              ) : (
                <div className="space-y-3">
                  {logs.map((log) => (
                    <div
                      key={log.executionId || log.id}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                            {log.executionId}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 font-semibold uppercase">
                            {log.trigger || "manual"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-bold uppercase ${
                              log.status === "error"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {log.status || "success"}
                          </span>
                        </div>
                        <span className="text-slate-500">
                          {formatDateTime(log.startTime)} &rarr; {formatDateTime(log.endTime)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-3 text-slate-700 dark:text-slate-300 font-semibold">
                        <span>Fetched: {log.totalFetched || 0}</span>
                        <span>New: {log.newlyDiscovered || 0}</span>
                        <span>Duplicates: {log.duplicatesSkipped || 0}</span>
                        <span>Rejected: {log.invalidRejected || 0}</span>
                        <span>Pending: {log.pendingApproval || 0}</span>
                        <span>Published: {log.published || 0}</span>
                        <span>Failed: {log.failedRecords || 0}</span>
                      </div>

                      {log.errorDetails && (
                        <div className="text-rose-600 dark:text-rose-400 font-medium">
                          Error: {log.errorDetails}
                        </div>
                      )}

                      {((log.rejectedSamples && log.rejectedSamples.length > 0) ||
                        (log.duplicateSamples && log.duplicateSamples.length > 0)) && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedLog(selectedLog?.executionId === log.executionId ? null : log)
                          }
                          className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
                        >
                          {selectedLog?.executionId === log.executionId
                            ? "Hide Rejected & Duplicate Details"
                            : "Inspect Rejected & Duplicate Samples"}
                        </button>
                      )}

                      {selectedLog?.executionId === log.executionId && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="font-bold text-rose-600 dark:text-rose-400">
                              Rejected Records ({log.rejectedSamples?.length || 0})
                            </div>
                            {(log.rejectedSamples || []).map((r, i) => (
                              <div key={i} className="text-slate-600 dark:text-slate-300">
                                &bull; {r.title} ({r.company}) &mdash; <code>{r.reason}</code>
                              </div>
                            ))}
                          </div>
                          <div className="space-y-1">
                            <div className="font-bold text-amber-600 dark:text-amber-400">
                              Duplicates Skipped ({log.duplicateSamples?.length || 0})
                            </div>
                            {(log.duplicateSamples || []).map((d, i) => (
                              <div key={i} className="text-slate-600 dark:text-slate-300">
                                &bull; {d.title} ({d.company}) &mdash; <code>{d.signal}</code>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Configure Fetch Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Configure Jobfound Ingestion Settings
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 font-bold text-slate-700 dark:text-slate-300">
                <span>Schedule Interval (Hours)</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={settingsForm.scheduleIntervalHours}
                  onChange={(e) => setSettingsForm({ ...settingsForm, scheduleIntervalHours: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </label>

              <label className="space-y-1 font-bold text-slate-700 dark:text-slate-300">
                <span>Max Jobs Per Run (1-200)</span>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={settingsForm.maxJobsPerRun}
                  onChange={(e) => setSettingsForm({ ...settingsForm, maxJobsPerRun: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </label>

              <label className="space-y-1 font-bold text-slate-700 dark:text-slate-300">
                <span>Batch Page Limit (5-100)</span>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={settingsForm.pageLimit}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pageLimit: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </label>

              <label className="space-y-1 font-bold text-slate-700 dark:text-slate-300">
                <span>Max Pages Per Run (1-5)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={settingsForm.maxPages}
                  onChange={(e) => setSettingsForm({ ...settingsForm, maxPages: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </label>

              <label className="space-y-1 font-bold text-slate-700 dark:text-slate-300">
                <span>Country Filter</span>
                <select
                  value={settingsForm.countryFilter}
                  onChange={(e) => setSettingsForm({ ...settingsForm, countryFilter: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">All Countries (India First Prioritized)</option>
                  <option value="India">India Only</option>
                  <option value="USA">USA Only</option>
                  <option value="UK">UK Only</option>
                </select>
              </label>

              <label className="space-y-1 font-bold text-slate-700 dark:text-slate-300">
                <span>Domain Filter</span>
                <select
                  value={settingsForm.domainFilter}
                  onChange={(e) => setSettingsForm({ ...settingsForm, domainFilter: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="Software Engineer">Software Engineer (Tech Verified)</option>
                  <option value="all">All Domains (Filtered Client-Side)</option>
                </select>
              </label>
            </div>

            <label className="flex items-start space-x-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settingsForm.autoPublishVerified)}
                onChange={(e) => setSettingsForm({ ...settingsForm, autoPublishVerified: e.target.checked })}
                className="mt-0.5 rounded"
              />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  Auto-publish direct company career links
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  When unchecked (recommended), all Jobfound roles enter Pending Approval. When checked, only verified direct company/ATS URLs publish automatically; LinkedIn/intermediary links still stay in Pending Approval.
                </div>
              </div>
            </label>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === "settings"}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {busyAction === "settings" ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
