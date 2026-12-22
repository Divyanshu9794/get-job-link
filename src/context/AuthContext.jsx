import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { auth, googleProvider, db } from "../firebase";
import { signInWithPopup, getAdditionalUserInfo, signOut, onAuthStateChanged } from "firebase/auth";
import { trackAuthEvent, setAnalyticsAdminMode } from "../utils/gaAnalytics";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  onSnapshot,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { ADMIN_EMAILS, ADMIN_EMAIL, isAdminEmail } from "../config/adminConfig.js";

export { ADMIN_EMAILS, ADMIN_EMAIL, isAdminEmail };

const AuthContext = createContext({
  currentUser: null,
  isAdmin: false,
  loadingAuth: true,
  userProfile: null,
  savedJobIds: new Set(),
  loginWithGoogle: async () => {},
  logout: async () => {},
  toggleSaveJob: async () => {},
  isJobSaved: () => false,
  updateUserProfile: async () => {},
  saveUserResume: async () => {},
  deleteUserResume: async () => {},
  saveAtsEvaluation: async () => {},
});

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [savedJobIds, setSavedJobIds] = useState(new Set());

  // Subscribe to user auth state & real-time profile/saved jobs
  useEffect(() => {
    let unsubSavedJobs = null;
    let unsubProfile = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        const adminStatus = ADMIN_EMAILS.some((em) => em.toLowerCase() === user.email?.toLowerCase());
        setIsAdmin(adminStatus);
        setAnalyticsAdminMode(adminStatus);

        // Ensure user document exists in Firestore and enroll for daily updates
        try {
          const userRef = doc(db, "users", user.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email.split("@")[0],
              photoURL: user.photoURL || "",
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              lastLoginAt: serverTimestamp(),
              dailyReminder: true,
              weeklyReminder: true,
              emailNotifications: true,
              reminderFrequency: "daily",
            });
          } else {
            await setDoc(
              userRef,
              {
                lastLoginAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }

          // Automatically enroll logged user into newsletter_subscribers for daily/weekly reminders
          if (user.email) {
            const subscriberId = user.email.toLowerCase().replace(/[^a-z0-9]/g, "_");
            const subRef = doc(db, "newsletter_subscribers", subscriberId);
            const subSnap = await getDoc(subRef);
            if (!subSnap.exists()) {
              await setDoc(subRef, {
                id: subscriberId,
                email: user.email.trim().toLowerCase(),
                uid: user.uid,
                displayName: user.displayName || user.email.split("@")[0],
                frequency: "daily",
                active: true,
                source: "user_login",
                consentVerified: true,
                consentSource: "user_login",
                consentTimestamp: new Date().toISOString(),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                lastLoginAt: serverTimestamp(),
              });
            } else {
              // Update login time and sync uid without altering active status if user opted out
              await setDoc(
                subRef,
                {
                  uid: user.uid,
                  displayName: user.displayName || user.email.split("@")[0],
                  lastLoginAt: serverTimestamp(),
                },
                { merge: true }
              );
            }
          }

          // Realtime listener on user profile (with error callback to avoid uncaught listener error)
          unsubProfile = onSnapshot(
            userRef,
            (docSnap) => {
              if (docSnap.exists()) {
                setUserProfile({ id: docSnap.id, ...docSnap.data() });
              }
            },
            (err) => {
              console.warn("User profile realtime sync warning:", err.message);
            }
          );

          // Realtime listener on saved jobs collection (with error callback to avoid uncaught listener error)
          const savedJobsCol = collection(db, "users", user.uid, "savedJobs");
          unsubSavedJobs = onSnapshot(
            savedJobsCol,
            (querySnap) => {
              const ids = new Set();
              querySnap.forEach((d) => ids.add(d.id));
              setSavedJobIds(ids);
            },
            (err) => {
              console.warn("Saved jobs realtime sync warning:", err.message);
            }
          );
        } catch (err) {
          console.error("Error setting up user profile listeners:", err);
        }
      } else {
        setCurrentUser(null);
        setIsAdmin(false);
        setAnalyticsAdminMode(false);
        setUserProfile(null);
        setSavedJobIds(new Set());
        if (unsubSavedJobs) unsubSavedJobs();
        if (unsubProfile) unsubProfile();
      }
      setLoadingAuth(false);
    });

    return () => {
      unsubscribeAuth();
      if (unsubSavedJobs) unsubSavedJobs();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const loginWithGoogle = async () => {
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const info = getAdditionalUserInfo(res);
      const adminStatus = isAdminEmail(res.user?.email);
      setAnalyticsAdminMode(adminStatus);
      if (!adminStatus) {
        trackAuthEvent(info?.isNewUser ? "sign_up" : "login", "google");
      }
      return res.user;
    } catch (err) {
      console.error("Google login failed", err);
      throw err;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Sign out failed", err);
      throw err;
    }
  };

  // Toggle Save / Bookmark a Job
  const toggleSaveJob = useCallback(
    async (job) => {
      if (!currentUser) {
        throw new Error("Please log in to save jobs to your profile.");
      }
      const targetJobId = String(job.id || job.jobId || "");
      if (!targetJobId) {
        throw new Error("Invalid job record: missing job ID.");
      }

      const jobRef = doc(db, "users", currentUser.uid, "savedJobs", targetJobId);
      if (savedJobIds.has(targetJobId)) {
        await deleteDoc(jobRef);
        setSavedJobIds((prev) => {
          const next = new Set(prev);
          next.delete(targetJobId);
          return next;
        });
        return false; // un-saved
      } else {
        await setDoc(jobRef, {
          jobId: targetJobId,
          userId: currentUser.uid,
          savedAt: serverTimestamp(),
          title: job.title || "Untitled Position",
          company: job.company || "Company",
          location: job.location || "India",
          jobType: job.jobType || "Full Time",
          experience: job.experience || "Not Disclosed",
          salary: job.salary || "Competitive",
          url: job.url || job.applyUrl || "",
          domain: job.domain || "",
        });
        setSavedJobIds((prev) => {
          const next = new Set(prev);
          next.add(targetJobId);
          return next;
        });
        return true; // saved
      }
    },
    [currentUser, savedJobIds]
  );

  const isJobSaved = useCallback(
    (jobId) => {
      return savedJobIds.has(jobId);
    },
    [savedJobIds]
  );

  // Update user profile fields (headline, phone, targetRole, etc.)
  const updateUserProfile = useCallback(
    async (fields) => {
      if (!currentUser) return;
      const userRef = doc(db, "users", currentUser.uid);
      await setDoc(
        userRef,
        {
          ...fields,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    },
    [currentUser]
  );

  // Save / Update Default Resume metadata and extracted text
  const saveUserResume = useCallback(
    async (resumeData) => {
      if (!currentUser) return;
      const userRef = doc(db, "users", currentUser.uid);
      await setDoc(
        userRef,
        {
          defaultResume: {
            ...resumeData,
            updatedAt: Date.now(),
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    },
    [currentUser]
  );

  // Delete User Default Resume
  const deleteUserResume = useCallback(async () => {
    if (!currentUser) return;
    const userRef = doc(db, "users", currentUser.uid);
    await setDoc(
      userRef,
      {
        defaultResume: null,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }, [currentUser]);

  // Save ATS evaluation to user's history
  const saveAtsEvaluation = useCallback(
    async (evalData) => {
      if (!currentUser) return;
      const historyRef = doc(
        collection(db, "users", currentUser.uid, "atsHistory")
      );
      await setDoc(historyRef, {
        id: historyRef.id,
        ...evalData,
        evaluatedAt: Date.now(),
      });
    },
    [currentUser]
  );

  // Update user notification & reminder preferences (syncs both users and newsletter_subscribers)
  const updateNotificationPreferences = useCallback(
    async (prefs) => {
      if (!currentUser) return;
      const userRef = doc(db, "users", currentUser.uid);
      await setDoc(
        userRef,
        {
          ...prefs,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (currentUser.email) {
        const subscriberId = currentUser.email.toLowerCase().replace(/[^a-z0-9]/g, "_");
        const subRef = doc(db, "newsletter_subscribers", subscriberId);
        const subDoc = {
          updatedAt: serverTimestamp(),
        };
        if (prefs.emailNotifications !== undefined) {
          subDoc.active = Boolean(prefs.emailNotifications);
        }
        if (prefs.reminderFrequency) {
          subDoc.frequency = prefs.reminderFrequency;
        } else if (prefs.dailyReminder) {
          subDoc.frequency = "daily";
        } else if (prefs.weeklyReminder) {
          subDoc.frequency = "weekly";
        }
        await setDoc(subRef, subDoc, { merge: true });
      }
    },
    [currentUser]
  );

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAdmin,
        loadingAuth,
        userProfile,
        savedJobIds,
        loginWithGoogle,
        logout,
        toggleSaveJob,
        isJobSaved,
        updateUserProfile,
        updateNotificationPreferences,
        saveUserResume,
        deleteUserResume,
        saveAtsEvaluation,
        adminEmail: ADMIN_EMAIL,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
