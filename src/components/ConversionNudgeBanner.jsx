import { useState, useEffect } from "react";
import { BellRing, X, Check, LogIn, ArrowRight, Sparkles } from "lucide-react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getStoredAttribution, trackAlertSubscription, trackGaEvent } from "../utils/gaAnalytics";

const DISMISS_KEY = "gjl_nudge_dismissed_at";
const SUBSCRIBED_KEY = "gjl_subscribed_email";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function shouldSuppressNudge() {
  try {
    if (localStorage.getItem(SUBSCRIBED_KEY)) return true;
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || "0");
    if (dismissedAt && Date.now() - dismissedAt < SEVEN_DAYS_MS) return true;
  } catch {
    // Ignore storage errors
  }
  return false;
}

export default function ConversionNudgeBanner() {
  const { currentUser, isAdmin, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [visible, setVisible] = useState(false);
  const [contextInfo, setContextInfo] = useState(null); // { mode: "post_apply" | "linkedin", company?, jobTitle? }
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  // 1. Trigger after clicking Apply on any job card or detail page
  useEffect(() => {
    const handlePostApply = (event) => {
      if (currentUser || isAdmin || shouldSuppressNudge()) return;
      const detail = event?.detail || {};
      setContextInfo({
        mode: "post_apply",
        company: detail.company || "",
        jobTitle: detail.jobTitle || "",
      });
      setVisible(true);
      trackGaEvent("nudge_shown", { trigger: "post_apply" });
    };

    window.addEventListener("gjl_post_apply_nudge", handlePostApply);
    return () => window.removeEventListener("gjl_post_apply_nudge", handlePostApply);
  }, [currentUser, isAdmin]);

  // 2. Gentle delayed trigger for LinkedIn-referred visitors who haven't signed in or subscribed
  useEffect(() => {
    if (currentUser || isAdmin || shouldSuppressNudge()) return;

    const attribution = getStoredAttribution();
    if (attribution?.utm_source?.toLowerCase() === "linkedin") {
      const timer = setTimeout(() => {
        if (!shouldSuppressNudge()) {
          setContextInfo((prev) => prev || { mode: "linkedin" });
          setVisible(true);
          trackGaEvent("nudge_shown", { trigger: "linkedin_session" });
        }
      }, 12000);
      return () => clearTimeout(timer);
    }
  }, [currentUser, isAdmin]);

  if (!visible || currentUser || isAdmin) return null;

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  };

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) {
      showToast("Please enter a valid email address.", "error");
      return;
    }

    setSubmitting(true);
    const subscriberId = cleaned.replace(/[^a-z0-9]/g, "_");
    const source = contextInfo?.mode === "post_apply" ? "post_apply_nudge" : "linkedin_nudge";

    try {
      await setDoc(
        doc(db, "newsletter_subscribers", subscriberId),
        {
          email: cleaned,
          frequency: "daily",
          includeRemote: true,
          active: true,
          source,
          consentVerified: true,
          consentSource: source,
          consentTimestamp: new Date().toISOString(),
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );
      try {
        localStorage.setItem(SUBSCRIBED_KEY, cleaned);
      } catch {
        // Ignore storage errors
      }
      trackAlertSubscription(source, "daily");
      setSubscribed(true);
      showToast("Subscribed! Daily verified tech jobs will reach your inbox.");
      setTimeout(() => setVisible(false), 2200);
    } catch (err) {
      console.error("Nudge subscription error:", err);
      showToast("Could not subscribe right now. Please try again.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await loginWithGoogle();
      trackGaEvent("nudge_google_signin", { trigger: contextInfo?.mode || "unknown" });
      showToast("Signed in! Daily job alerts and bookmarks are now active.");
      setVisible(false);
    } catch (err) {
      if (err?.code !== "auth/popup-closed-by-user") {
        showToast("Login failed: " + err.message, "error");
      }
    }
  };

  const isPostApply = contextInfo?.mode === "post_apply";

  return (
    <aside
      aria-label="Daily job alert prompt"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:w-[390px] z-50 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/80 rounded-2xl shadow-2xl p-4 animate-in fade-in duration-200"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            {isPostApply ? <BellRing className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          </div>
          <div>
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug">
              {isPostApply
                ? contextInfo.company
                  ? `Applying to ${contextInfo.company}?`
                  : "Applied! Want similar roles daily?"
                : "Get tomorrow's verified tech jobs first"}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
              1-click daily alerts with direct company links. Unsubscribe anytime.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss prompt"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {subscribed ? (
        <div className="mt-3 flex items-center space-x-2 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 rounded-xl px-3 py-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>You&apos;re subscribed to daily verified openings!</span>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <form onSubmit={handleSubscribe} className="flex gap-1.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email for daily alerts..."
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center space-x-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shrink-0 transition-colors disabled:opacity-60"
            >
              <span>{submitting ? "..." : "Notify Me"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center space-x-1.5 py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-[11px] transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Or continue with Google (sync bookmarks &amp; ATS score)</span>
          </button>
        </div>
      )}
    </aside>
  );
}
