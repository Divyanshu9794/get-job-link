import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAdJURK2WoFuP-gTPqdKD9RV516RZQ-ueo",
  authDomain: "get-job-link.firebaseapp.com",
  projectId: "get-job-link",
  storageBucket: "get-job-link.firebasestorage.app",
  messagingSenderId: "90243575495",
  appId: "1:90243575495:web:1b54bee58cd2cadaf298e2",
  measurementId: "G-7LPCET02EM"
};

const app = initializeApp(firebaseConfig);

export let analytics = null;
if (typeof window !== "undefined") {
  try {
    analytics = getAnalytics(app);
  } catch (err) {
    console.warn("Firebase Analytics initialization skipped:", err?.message);
  }
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);
