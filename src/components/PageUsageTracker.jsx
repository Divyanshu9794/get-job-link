import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { recordPageUsage } from "../utils/pageUsageTracker";
import { captureAttributionFromUrl } from "../utils/gaAnalytics";

export default function PageUsageTracker() {
  const location = useLocation();
  const { currentUser } = useAuth();

  useEffect(() => {
    captureAttributionFromUrl(location.search);
  }, [location.search]);

  useEffect(() => {
    recordPageUsage({
      pathname: location.pathname,
      currentUser,
    });
  }, [location.pathname, currentUser]);

  return null;
}
