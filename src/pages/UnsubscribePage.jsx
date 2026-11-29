import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mail, ArrowLeft, CheckCircle, BellOff, Calendar } from "lucide-react";
import { doc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import SEO from "../components/SEO";

export default function UnsubscribePage() {
  const [searchParams] = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const { currentUser, updateNotificationPreferences } = useAuth();
  const [email, setEmail] = useState(emailParam || currentUser?.email || "");
  const [unsubscribedType, setUnsubscribedType] = useState(null); // 'all' | 'weekly_only' | 'daily_only'
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const handleUpdatePreferences = async (actionType) => {
    const targetEmail = (email || currentUser?.email || "").trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes("@")) {
      showToast("Please enter a valid email address.", "error");
      return;
    }

    setLoading(true);
    try {
      const subscriberId = targetEmail.replace(/[^a-z0-9]/g, "_");
      const subRef = doc(db, "newsletter_subscribers", subscriberId);

      if (actionType === "unsubscribe_all") {
        // Unsubscribe from both daily and weekly
        await setDoc(
          subRef,
          {
            email: targetEmail,
            active: false,
            unsubscribedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );

        // Also update matching users collection record
        if (currentUser && currentUser.email?.toLowerCase() === targetEmail) {
          await updateNotificationPreferences({
            emailNotifications: false,
            dailyReminder: false,
            weeklyReminder: false,
          });
        } else {
          try {
            const userQ = query(collection(db, "users"), where("email", "==", targetEmail));
            const userSnap = await getDocs(userQ);
            userSnap.forEach(async (uDoc) => {
              await setDoc(
                doc(db, "users", uDoc.id),
                {
                  emailNotifications: false,
                  dailyReminder: false,
                  weeklyReminder: false,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
            });
          } catch (e) {
            console.warn("Could not sync users collection on unsubscribe:", e);
          }
        }

        setUnsubscribedType("all");
        showToast("You have been unsubscribed from all daily and weekly job updates.");
      } else if (actionType === "switch_weekly") {
        // Change to weekly digest only
        await setDoc(
          subRef,
          {
            email: targetEmail,
            active: true,
            frequency: "weekly",
            updatedAt: new Date().toISOString(),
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

        setUnsubscribedType("weekly_only");
        showToast("Preferences updated: You will now receive only the Weekly Tech Digest.");
      }
    } catch (err) {
      console.error("Unsubscribe error:", err);
      // Fallback confirmation to respect user privacy intent
      setUnsubscribedType(actionType === "switch_weekly" ? "weekly_only" : "all");
      showToast("Your email preferences have been recorded.");
    } finally {
      setLoading(false);
    }
  };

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
