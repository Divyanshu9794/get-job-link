import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { setConsent } from "firebase/analytics";
import {
  getStoredConsent,
  updateConsentPreferences,
} from "../utils/consentMode";

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [adsEnabled, setAdsEnabled] = useState(false);

  useEffect(() => {
    const stored = getStoredConsent();
    if (!stored || !stored.decided) {
      setVisible(true);
    } else {
      setAnalyticsEnabled(Boolean(stored.analytics));
      setAdsEnabled(Boolean(stored.ads));
    }

    const handleOpenSettings = () => {
      const current = getStoredConsent();
      setAnalyticsEnabled(Boolean(current?.analytics));
      setAdsEnabled(Boolean(current?.ads));
      setShowCustomize(true);
      setVisible(true);
    };

    window.addEventListener("gjl_open_consent_settings", handleOpenSettings);
    return () => window.removeEventListener("gjl_open_consent_settings", handleOpenSettings);
  }, []);

  if (!visible) return null;

  const applyChoice = (analytics, ads) => {
    updateConsentPreferences({ analytics, ads }, setConsent);
    setAnalyticsEnabled(analytics);
    setAdsEnabled(ads);
    setShowCustomize(false);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and analytics consent preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-4 sm:p-5 text-xs text-slate-700 dark:text-slate-300"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-slate-900 dark:text-white">
              Privacy &amp; Analytics Preferences
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Google Consent Mode v2 enabled
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => applyChoice(false, false)}
          aria-label="Reject non-essential cookies and close"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="mt-2.5 leading-relaxed text-slate-600 dark:text-slate-300">
        We use essential cookies for sign-in and theme settings. With your consent, we also use
        Google Analytics to improve job discovery and Google AdSense to keep GetJobLink free. Read
        our{" "}
        <Link
          to="/privacy-policy"
          className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
        >
          Privacy Policy
        </Link>
        .
      </p>

      {showCustomize && (
        <div className="mt-3 space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-slate-900 dark:text-white block">
                Essential Storage
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Required for authentication, preferences &amp; security
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
              Always On
            </span>
          </div>

          <label className="flex items-center justify-between gap-2 cursor-pointer pt-1 border-t border-slate-200/70 dark:border-slate-700">
            <div>
              <span className="font-semibold text-slate-900 dark:text-white block">
                Analytics (GA4)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Helps measure job discovery &amp; direct apply clicks
              </span>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-2 cursor-pointer pt-1 border-t border-slate-200/70 dark:border-slate-700">
            <div>
              <span className="font-semibold text-slate-900 dark:text-white block">
                Ad Personalization (AdSense)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Controls ad_storage, ad_user_data &amp; ad_personalization
              </span>
            </div>
            <input
              type="checkbox"
              checked={adsEnabled}
              onChange={(e) => setAdsEnabled(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </label>
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
        {!showCustomize ? (
          <button
            type="button"
            onClick={() => setShowCustomize(true)}
            className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Customize</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => applyChoice(analyticsEnabled, adsEnabled)}
            className="px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-bold transition-colors"
          >
            Save Preferences
          </button>
        )}

        <button
          type="button"
          onClick={() => applyChoice(false, false)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors"
        >
          Essential Only
        </button>

        <button
          type="button"
          onClick={() => applyChoice(true, true)}
          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs transition-colors"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}
