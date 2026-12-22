import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Mail,
  Send,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
  Activity,
  Ban,
  Users,
  Power,
  Eye,
  ExternalLink,
  Clock,
  Info,
} from "lucide-react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getJobTimestamp } from "../utils/jobClassification";
import { isJobExpired } from "../utils/seoHelpers";
import { generateDigestEmailTemplate } from "../utils/jobAlertEngine";

const GITHUB_TEST_WORKFLOW_URL =
  "https://github.com/Divyanshu9794/get-job-link/actions/workflows/email-test-preview.yml";

export default function AdminEmailAutomationPanel({ subscribersList = [], jobs = [] }) {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [loadingStatus, setLoadingStatus] = useState(false);
  const [updatingAutomation, setUpdatingAutomation] = useState(false);
  const [automation, setAutomation] = useState({
    enabled: false,
    instantAlertsEnabled: false,
    dailyLimit: 280,
  });
  const [lastTestEmail, setLastTestEmail] = useState(null);
  const [emailsSentToday, setEmailsSentToday] = useState(0);
  const [recentLogs, setRecentLogs] = useState([]);
  const [recentCampaigns, setRecentCampaigns] = useState([]);
  const [suppressedCount, setSuppressedCount] = useState(0);

  const [previewType, setPreviewType] = useState("daily");
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadEmailStatus = useCallback(async () => {
    if (!currentUser) return;
    setLoadingStatus(true);
    try {
      const todayKey = new Date().toISOString().split("T")[0];
      const [autoSnap, statusSnap, todaySnap, logsSnap, campaignsSnap, suppSnap] =
        await Promise.all([
          getDoc(doc(db, "email_settings", "automation")),
          getDoc(doc(db, "email_settings", "status")),
          getDoc(doc(db, "email_daily_stats", todayKey)),
          getDocs(query(collection(db, "email_delivery_logs"), orderBy("createdAt", "desc"), limit(100))),
          getDocs(query(collection(db, "email_campaigns"), orderBy("createdAt", "desc"), limit(10))),
          getDocs(collection(db, "email_suppressions")),
        ]);

      if (autoSnap.exists()) {
        setAutomation({
          enabled: false,
          instantAlertsEnabled: false,
          dailyLimit: 280,
          ...autoSnap.data(),
        });
      }
      setLastTestEmail(statusSnap.exists() ? statusSnap.data()?.lastTestEmail || null : null);
      setEmailsSentToday(todaySnap.exists() ? Number(todaySnap.data()?.sentCount || 0) : 0);
      setRecentLogs(logsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setRecentCampaigns(campaignsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setSuppressedCount(suppSnap.size);
    } catch (err) {
      console.warn("Could not load Firestore email telemetry:", err);
      showToast("Failed to load email telemetry from Firestore.", "error");
    } finally {
      setLoadingStatus(false);
    }
  }, [currentUser, showToast]);

  useEffect(() => {
    loadEmailStatus();
  }, [loadEmailStatus]);

  const handleUpdateAutomation = async (patch) => {
    setUpdatingAutomation(true);
    try {
      const nextConfig = {
        ...automation,
        ...patch,
        dailyLimit: Math.min(280, Math.max(1, Number((patch.dailyLimit ?? automation.dailyLimit) || 280))),
        updatedBy: currentUser?.email || "admin",
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "email_settings", "automation"), nextConfig, { merge: true });
      setAutomation(nextConfig);
      showToast("Email automation settings saved to Firestore.");
    } catch (err) {
      showToast(err?.message || "Could not update automation settings.", "error");
    } finally {
      setUpdatingAutomation(false);
    }
  };

  const metrics = useMemo(() => {
    const monthKey = new Date().toISOString().slice(0, 7);
    const totalSubscribers = subscribersList.length;
    const verifiedSubscribers = subscribersList.filter(
      (s) =>
        s.email &&
        s.suppressed !== true &&
        (s.consentVerified === true || (Boolean(s.source) && Boolean(s.createdAt)))
    ).length;
    const activeSubscribers = subscribersList.filter(
      (s) => s.active !== false && !s.unsubscribedAt && s.suppressed !== true && s.bounceType !== "hard"
    ).length;
    const unsubscribes = subscribersList.filter(
      (s) => s.active === false || Boolean(s.unsubscribedAt)
    ).length;

    const monthLogs = recentLogs.filter((l) => (l.monthKey || String(l.createdAt || "").slice(0, 7)) === monthKey);
    const emailsSentThisMonth = monthLogs.filter((l) => l.status !== "failed").length;
    const successfulDeliveries = monthLogs.filter((l) => l.status === "delivered").length;
    const failedDeliveries = monthLogs.filter((l) => l.status === "failed").length;
    const bounces = monthLogs.filter((l) =>
      ["hard_bounce", "soft_bounce", "blocked"].includes(l.status)
    ).length;

    return {
      totalSubscribers,
      verifiedSubscribers,
      activeSubscribers,
      unsubscribes,
      emailsSentThisMonth,
      successfulDeliveries,
      failedDeliveries,
      bounces,
    };
  }, [subscribersList, recentLogs]);

  const digestPreview = useMemo(() => {
    if (!previewOpen) return null;
    const eligible = jobs
      .filter((j) => !isJobExpired(j) && j.status !== "pending_approval")
      .sort((a, b) => (getJobTimestamp(b) || 0) - (getJobTimestamp(a) || 0))
      .slice(0, 6);
    const rendered = generateDigestEmailTemplate({
      type: previewType,
      jobs: eligible,
      subscriberEmail: currentUser?.email || "preview@getjoblink.in",
      recipientName: "Preview",
    });
    return { ...rendered, jobCount: eligible.length };
  }, [previewOpen, previewType, jobs, currentUser]);

  const lastCampaign = recentCampaigns[0] || null;

  return (
    <div className="space-y-5">
      {/* Architecture & Runner Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Runner Dispatch & Test Delivery Status */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Brevo Email Runner (GitHub Actions + Spark)
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Reads live delivery logs and test status from Firestore. Sending emails runs securely
                in GitHub Actions so <code>BREVO_API_KEY</code> is never exposed in the browser.
              </p>
            </div>
            <button
              type="button"
              onClick={loadEmailStatus}
              disabled={loadingStatus}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              title="Refresh Firestore email telemetry"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${loadingStatus ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>

          <div className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/70 rounded-2xl p-3.5 text-xs text-blue-900 dark:text-blue-200 space-y-2">
            <div className="flex items-start space-x-2">
              <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold block">
                  Features executed via GitHub Actions (requires backend secret)
                </span>
                <p className="leading-relaxed opacity-90">
                  Live test email sending, single-recipient digest tests, Brevo account quota checks,
                  and SMTP event sync run in GitHub Actions without needing Firebase Blaze Cloud Functions.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={GITHUB_TEST_WORKFLOW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors"
              >
                <span>Open Test &amp; Preview Workflow</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setPreviewOpen((v) => !v)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-white dark:bg-slate-800 border border-blue-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-bold rounded-xl transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{previewOpen ? "Hide Digest Preview" : "Preview Digest In-Browser"}</span>
              </button>
            </div>
          </div>

          {/* Last Test Delivery Status (Live from Firestore) */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-3.5 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Last Test Delivery Status (Firestore)
            </span>
            {lastTestEmail ? (
              <div className="space-y-0.5 text-slate-700 dark:text-slate-300">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{lastTestEmail.recipientEmail}</span>
                  <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700">
                    {lastTestEmail.status}
                  </span>
                </div>
                {lastTestEmail.messageId && (
                  <div className="font-mono text-[11px] text-slate-400 truncate">
                    ID: {lastTestEmail.messageId}
                  </div>
                )}
                {lastTestEmail.sentAt && (
                  <div className="text-[11px] text-slate-400">
                    {new Date(lastTestEmail.sentAt).toLocaleString()}
                  </div>
                )}
              </div>
            ) : (
              <span className="text-slate-400">
                No test email logged to Firestore yet. Run <code>send-test-email</code> or{" "}
                <code>send-test-digest</code> in GitHub Actions to record status here.
              </span>
            )}
          </div>
        </div>

        {/* 2. Digest Automation Controls (Direct Firestore Read/Write) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Campaign Automation Controls (Firestore)
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                GitHub Actions workflows read <code>email_settings/automation</code> before sending.
                Keep paused until you approve launch.
              </p>
            </div>

            <button
              type="button"
              disabled={updatingAutomation}
              onClick={() => handleUpdateAutomation({ enabled: !automation.enabled })}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
                automation.enabled
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{automation.enabled ? "Digests: ON" : "Digests: PAUSED"}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-3.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Daily Safety Cap
              </span>
              <span className="text-base font-black text-blue-600 dark:text-blue-400 mt-0.5 block">
                {automation.dailyLimit || 280} / day
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-3.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Suppressed Emails
              </span>
              <span className="text-base font-black text-rose-600 dark:text-rose-400 mt-0.5 block">
                {suppressedCount}
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-3.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Instant Polling
              </span>
              <button
                type="button"
                disabled={updatingAutomation}
                onClick={() =>
                  handleUpdateAutomation({ instantAlertsEnabled: !automation.instantAlertsEnabled })
                }
                className={`mt-1 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors ${
                  automation.instantAlertsEnabled
                    ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                    : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                {automation.instantAlertsEnabled ? "Polling ON" : "Polling PAUSED"}
              </button>
            </div>
          </div>

          {lastCampaign ? (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-3.5 text-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Last Campaign Status
              </span>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200 uppercase">
                  {lastCampaign.campaignType} ({lastCampaign.periodKey})
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {lastCampaign.status}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Accepted: {lastCampaign.sent || 0} &bull; Failed: {lastCampaign.failed || 0} &bull;
                Dupes skipped: {lastCampaign.duplicatesSkipped || 0}
              </span>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 rounded-2xl p-3.5 text-xs text-slate-400">
              No automated digest campaigns have run yet.
            </div>
          )}
        </div>
      </div>

      {/* Live Digest Preview Panel (Client-side from Firestore jobs) */}
      {previewOpen && digestPreview && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                In-Browser Digest Preview ({digestPreview.jobCount} active jobs)
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Subject: <strong>{digestPreview.subject}</strong>
              </p>
            </div>
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
              {["daily", "weekly"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPreviewType(t)}
                  className={`px-3 py-1 rounded-lg capitalize ${
                    previewType === t
                      ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <iframe
            title="Digest Preview"
            srcDoc={digestPreview.html}
            className="w-full h-96 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white"
          />
        </div>
      )}

      {/* Delivery & Subscriber Safety Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
        {[
          { label: "Total Subs", val: metrics.totalSubscribers, icon: Users },
          { label: "Verified", val: metrics.verifiedSubscribers, icon: ShieldCheck },
          { label: "Active", val: metrics.activeSubscribers, icon: Activity },
          { label: "Sent Today", val: emailsSentToday, icon: Send },
          { label: "Sent Month", val: metrics.emailsSentThisMonth, icon: Mail },
          { label: "Delivered", val: metrics.successfulDeliveries, icon: CheckCircle2 },
          { label: "Failed / Bounce", val: metrics.failedDeliveries + metrics.bounces, icon: AlertTriangle },
          { label: "Unsubscribed", val: metrics.unsubscribes, icon: Ban },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between text-slate-400 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  {item.label}
                </span>
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span className="text-lg font-black text-slate-900 dark:text-white">
                {item.val.toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>

      {/* Campaign History & Delivery Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Recent Campaigns (Firestore)</span>
            </h4>
          </div>
          {recentCampaigns.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {recentCampaigns.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between py-2 border-b border-slate-50 dark:border-slate-800 last:border-0"
                >
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 uppercase">
                      {c.campaignType} &bull; {c.periodKey}
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Sent: {c.sent || 0} | Failed: {c.failed || 0} | Dupes skipped:{" "}
                      {c.duplicatesSkipped || 0}
                    </span>
                  </div>
                  <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-400">
              No campaign runs logged yet.
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
              <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Recent Delivery &amp; Failure Logs</span>
            </h4>
          </div>
          {recentLogs.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {recentLogs.slice(0, 20).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-2 py-2 border-b border-slate-50 dark:border-slate-800 last:border-0"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                      {log.email || "masked"} ({log.campaignType})
                    </span>
                    <span className="text-[11px] text-slate-400 block truncate">
                      {log.error || log.messageId || log.createdAt}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 font-bold uppercase text-[10px] px-2 py-0.5 rounded ${
                      log.status === "delivered"
                        ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                        : log.status === "failed" || log.status === "hard_bounce"
                        ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-400">
              No delivery logs recorded in Firestore yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
