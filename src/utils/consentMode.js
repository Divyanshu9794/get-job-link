/**
 * Google Consent Mode v2 State & Helper Utilities
 *
 * Defaults all analytics & advertising storage signals to "denied" until the
 * visitor explicitly grants consent via the CookieConsentBanner or Privacy Policy.
 */

export const CONSENT_STORAGE_KEY = "gjl_consent_v2";
export const CONSENT_VERSION = 2;

export const DEFAULT_CONSENT_PREFERENCES = {
  version: CONSENT_VERSION,
  analytics: false,
  ads: false,
  decided: false,
  updatedAt: null,
};

/**
 * Maps internal consent flags to Google Consent Mode v2 parameters.
 * @param {{ analytics?: boolean, ads?: boolean } | null} prefs
 */
export function toGtagConsentSettings(prefs) {
  const analyticsGranted = Boolean(prefs?.analytics);
  const adsGranted = Boolean(prefs?.ads);

  return {
    ad_storage: adsGranted ? "granted" : "denied",
    ad_user_data: adsGranted ? "granted" : "denied",
    ad_personalization: adsGranted ? "granted" : "denied",
    analytics_storage: analyticsGranted ? "granted" : "denied",
    functionality_storage: "granted",
    security_storage: "granted",
  };
}

/**
 * Reads stored consent preferences from localStorage (returns null if undecided).
 */
export function getStoredConsent() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage?.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.version !== CONSENT_VERSION) {
      return null;
    }
    return {
      version: CONSENT_VERSION,
      analytics: Boolean(parsed.analytics),
      ads: Boolean(parsed.ads),
      decided: Boolean(parsed.decided ?? true),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : null,
    };
  } catch {
    return null;
  }
}

/**
 * Returns true ONLY when the user has explicitly granted analytics consent.
 * Never assumes consent.
 */
export function hasAnalyticsConsent() {
  const stored = getStoredConsent();
  return Boolean(stored && stored.decided && stored.analytics === true);
}

/**
 * Returns true ONLY when the user has explicitly granted ad personalization/storage consent.
 */
export function hasAdsConsent() {
  const stored = getStoredConsent();
  return Boolean(stored && stored.decided && stored.ads === true);
}

/**
 * Dispatches gtag consent commands safely when gtag is present.
 */
function dispatchGtagConsent(command, settings) {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.gtag === "function") {
      window.gtag("consent", command, settings);
    } else if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(["consent", command, settings]);
    }
  } catch {
    // Ignore gtag dispatch errors in restricted environments
  }
}

/**
 * Checks whether a `gtag('consent', 'default', ...)` command has already been pushed
 * (e.g., by the synchronous inline script in index.html).
 */
function hasDefaultConsentInDataLayer() {
  if (typeof window === "undefined" || !Array.isArray(window.dataLayer)) return false;
  return window.dataLayer.some((entry) => {
    if (!entry) return false;
    return entry[0] === "consent" && entry[1] === "default";
  });
}

/**
 * Applies the initial Consent Mode v2 defaults before Firebase Analytics initializes.
 * Establishes ONE owner per command:
 *  - If index.html already pushed `gtag('consent', 'default', ...)`, do not emit a duplicate gtag default.
 *  - Otherwise emit via `firebaseSetConsent` when provided, or `dispatchGtagConsent` as fallback.
 * @param {(settings: object) => void} [firebaseSetConsent]
 */
export function applyInitialConsent(firebaseSetConsent) {
  const stored = getStoredConsent();
  const settings = toGtagConsentSettings(stored);
  const alreadyInitializedByHead = hasDefaultConsentInDataLayer();

  if (!alreadyInitializedByHead) {
    if (typeof firebaseSetConsent === "function") {
      try {
        firebaseSetConsent(settings);
      } catch {
        // Ignore if analytics is unavailable
      }
    } else {
      dispatchGtagConsent("default", { ...settings, wait_for_update: 500 });
    }
  }
  return settings;
}

/**
 * Persists user consent choices and updates Google Consent Mode v2 + Firebase Analytics.
 * Uses a SINGLE owner for the `update` command to prevent duplicate Tag Assistant updates.
 * @param {{ analytics: boolean, ads: boolean }} choice
 * @param {(settings: object) => void} [firebaseSetConsent]
 */
export function updateConsentPreferences(choice, firebaseSetConsent) {
  const record = {
    version: CONSENT_VERSION,
    analytics: Boolean(choice?.analytics),
    ads: Boolean(choice?.ads),
    decided: true,
    updatedAt: Date.now(),
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage?.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage restrictions
    }
  }

  const settings = toGtagConsentSettings(record);
  if (typeof firebaseSetConsent === "function") {
    try {
      firebaseSetConsent(settings);
    } catch {
      // Ignore if analytics is unavailable
    }
  } else {
    dispatchGtagConsent("update", settings);
  }

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new CustomEvent("gjl_consent_updated", { detail: record }));
    } catch {
      // Ignore event dispatch issues
    }
  }

  return record;
}

/**
 * Clears stored consent and reverts Consent Mode v2 to denied defaults.
 * Uses a SINGLE owner for the `update` command to prevent duplicate Tag Assistant updates.
 * @param {(settings: object) => void} [firebaseSetConsent]
 */
export function resetConsentPreferences(firebaseSetConsent) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage?.removeItem(CONSENT_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
  const settings = toGtagConsentSettings(null);
  if (typeof firebaseSetConsent === "function") {
    try {
      firebaseSetConsent(settings);
    } catch {
      // Ignore
    }
  } else {
    dispatchGtagConsent("update", settings);
  }

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent("gjl_consent_updated", { detail: { ...DEFAULT_CONSENT_PREFERENCES } })
      );
    } catch {
      // Ignore
    }
  }
}

/**
 * Opens the Cookie & Privacy Preferences dialog from anywhere in the app.
 */
export function openConsentSettings() {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent("gjl_open_consent_settings"));
  } catch {
    // Ignore
  }
}
