import { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mail, ArrowLeft, CheckCircle, BellOff, Calendar, AlertTriangle } from "lucide-react";
import { doc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { trackEmailUnsubscribe } from "../utils/gaAnalytics";
import SEO from "../components/SEO";

const CONSUMED_JTI_KEY = "gjl_consumed_unsub_jti";

function isTokenLocallyExpired(expParam) {
  if (!expParam) return false;
  const expNum = Number(expParam);
  return Number.isFinite(expNum) && Date.now() > expNum;
}

function isJtiLocallyReplayed(jtiParam) {
  if (!jtiParam || typeof window === "undefined") return false;
  try {
    const raw = window.localStorage?.getItem(CONSUMED_JTI_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) && list.includes(jtiParam);
  } catch {
    return false;
  }
}

function markJtiLocallyConsumed(jtiParam) {
  if (!jtiParam || typeof window === "undefined") return;
  try {
    const raw = window.localStorage?.getItem(CONSUMED_JTI_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? [...new Set([...list, jtiParam])].slice(-25) : [jtiParam];
    window.localStorage?.setItem(CONSUMED_JTI_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export default function UnsubscribePage() {
  const [searchParams] = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const tokenParam = searchParams.get("token") || "";
  const expParam = searchParams.get("exp") || "";
  const jtiParam = searchParams.get("jti") || "";

  const { currentUser, updateNotificationPreferences } = useAuth();
  const [email, setEmail] = useState(emailParam || currentUser?.email || "");
  const [unsubscribedType, setUnsubscribedType] = useState(null); // 'all' | 'weekly_only'
  const [tokenError, setTokenError] = useState(null);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const handleUpdatePreferences = useCallback(async (actionType) => {
    const targetEmail = (email || currentUser?.email || "").trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes("@")) {
      showToast("Please enter a valid email address.", "error");
      return;
    }

    if (tokenParam && isTokenLocallyExpired(expParam)) {
      setTokenError("This unsubscribe link has expired. Confirm your email below to unsubscribe manually.");
      return;
    }
    if (jtiParam && isJtiLocallyReplayed(jtiParam) && !unsubscribedType) {
      setUnsubscribedType("all");
      return;
    }

    setTokenError(null);
    setLoading(true);
    try {
      const subscriberId = targetEmail.replace(/[^a-z0-9]/g, "_");
      const subRef = doc(db, "newsletter_subscribers", subscriberId);
      const nowIso = new Date().toISOString();

      if (actionType === "unsubscribe_all") {
        await setDoc(
          subRef,
          {
            email: targetEmail,
            active: false,
            unsubscribedAt: nowIso,
            updatedAt: nowIso,
            unsubscribeSource: tokenParam ? "email_token_link" : "manual_page",
            ...(tokenParam ? { unsubscribeToken: tokenParam } : {}),
            ...(expParam ? { unsubscribeTokenExp: Number(expParam) || null } : {}),
            ...(jtiParam ? { unsubscribeJti: jtiParam } : {}),
          },
          { merge: true }
        );

        if (currentUser && currentUser.email?.toLowerCase() === targetEmail) {
          await updateNotificationPreferences({
            emailNotifications: false,
            dailyReminder: false,
            weeklyReminder: false,
          });
        } else if (currentUser) {
          try {
            const userQ = query(collection(db, "users"), where("email", "==", targetEmail));
            const userSnap = await getDocs(userQ);
            await Promise.all(
              userSnap.docs.map((uDoc) =>
                setDoc(
                  doc(db, "users", uDoc.id),
                  {
                    emailNotifications: false,
                    dailyReminder: false,
                    weeklyReminder: false,
                    updatedAt: nowIso,
                  },
                  { merge: true }
                )
              )
            );
          } catch (e) {
            console.warn("Could not sync users collection on unsubscribe:", e);
          }
        }

        if (jtiParam) markJtiLocallyConsumed(jtiParam);
        trackEmailUnsubscribe("all", tokenParam ? "email_token_link" : "manual");
        setUnsubscribedType("all");
        showToast("You have been unsubscribed from all daily and weekly job updates.");
      } else if (actionType === "switch_weekly") {
        await setDoc(
          subRef,
          {
            email: targetEmail,
            active: true,
            frequency: "weekly",
            updatedAt: nowIso,
            unsubscribeSource: tokenParam ? "email_token_link" : "manual_page",
          },
          { merge: true }
        );

        if (currentUser && currentUser.email?.toLowerCase() === targetEmail) {
          await updateNotificationPreferences({
            emailNotifications: true,
            dailyReminder: false,
            weeklyReminder: true,
            reminderFrequency: "weekly",
          });
        }

        if (jtiParam) markJtiLocallyConsumed(jtiParam);
        trackEmailUnsubscribe("weekly_only", tokenParam ? "email_token_link" : "manual");
        setUnsubscribedType("weekly_only");
        showToast("Preferences updated: You will now receive only the Weekly Tech Digest.");
      }
    } catch (err) {
      console.error("Unsubscribe error:", err);
      showToast("Could not update preferences right now. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  }, [email, currentUser, tokenParam, expParam, jtiParam, unsubscribedType, showToast, updateNotificationPreferences]);

  useEffect(() => {
    if (emailParam && tokenParam && !unsubscribedType && !tokenError) {
      handleUpdatePreferences("unsubscribe_all");
    }
  }, [emailParam, tokenParam, unsubscribedType, tokenError, handleUpdatePreferences]);

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center space-y-6">
      <SEO
        title="Manage Email Preferences & Unsubscribe"
        description="Easily update your daily job alerts and weekly tech digest email preferences or unsubscribe with 1 click."
        noIndex={true}
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
          {unsubscribedType ? <CheckCircle className="w-6 h-6 text-emerald-500" /> : <Mail className="w-6 h-6" />}
        </div>

        {unsubscribedType ? (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              {unsubscribedType === "all" ? "Unsubscribed Successfully" : "Preferences Saved"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {unsubscribedType === "all" ? (
                <>
                  You have been removed from all daily tech job updates and weekly digests for{" "}
                  <span className="font-bold text-slate-800 dark:text-slate-200">{email}</span>. You can re-enable alerts anytime in your profile.
                </>
              ) : (
                <>
                  Your email <span className="font-bold text-slate-800 dark:text-slate-200">{email}</span> has been switched to the{" "}
                  <span className="font-bold text-blue-600">Weekly Tech Jobs Digest</span>. You will no longer receive daily alerts.
                </>
              )}
            </p>
            <div className="pt-3">
              <Link
                to="/jobs/india"
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Job Board</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5 text-xs text-left">
            <div className="text-center space-y-1">
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                Email Notification Preferences
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Confirm your email address below to customize or unsubscribe from job reminders.
              </p>
            </div>

            {tokenError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{tokenError}</span>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Your Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleUpdatePreferences("unsubscribe_all")}
                className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center space-x-2"
              >
                <BellOff className="w-4 h-4" />
                <span>{loading ? "Updating..." : "Unsubscribe from All Updates"}</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleUpdatePreferences("switch_weekly")}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl transition-colors flex items-center justify-center space-x-2"
              >
                <Calendar className="w-4 h-4 text-blue-500" />
                <span>Switch to Weekly Digest Only (1 email/week)</span>
              </button>
            </div>

            <div className="pt-2 text-center">
              <Link
                to="/profile"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-[11px] underline"
              >
                Manage all notification preferences in your profile
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
