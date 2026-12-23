import { useEffect, useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { recordPageUsage } from "../utils/pageUsageTracker";
import {
  captureAttributionFromUrl,
  setAnalyticsAdminMode,
  syncRouteAnalyticsContext,
  trackConsentGrantedPageView,
  trackEmailLandingIfPresent,
  trackShareLinkVisitIfPresent,
} from "../utils/gaAnalytics";

export default function PageUsageTracker() {
  const location = useLocation();
  const { currentUser, isAdmin } = useAuth();

  useEffect(() => {
    captureAttributionFromUrl(location.search);
    trackEmailLandingIfPresent(location.search, location.pathname);
    trackShareLinkVisitIfPresent(location.search, location.pathname);
  }, [location.search, location.pathname]);

  useLayoutEffect(() => {
    setAnalyticsAdminMode(isAdmin, location.pathname);
    syncRouteAnalyticsContext(location.pathname);
  }, [location.pathname, isAdmin]);

  useEffect(() => {
    const handleConsentUpdate = (event) => {
      syncRouteAnalyticsContext(location.pathname);
      if (event?.detail?.analytics === true) {
        trackConsentGrantedPageView(location.pathname, { search: location.search });
        trackEmailLandingIfPresent(location.search, location.pathname);
        trackShareLinkVisitIfPresent(location.search, location.pathname);
      }
    };
    window.addEventListener("gjl_consent_updated", handleConsentUpdate);
    return () => window.removeEventListener("gjl_consent_updated", handleConsentUpdate);
  }, [location.pathname, location.search]);

  useEffect(() => {
    recordPageUsage({
      pathname: location.pathname,
      currentUser,
    });
  }, [location.pathname, currentUser]);

  return null;
}
