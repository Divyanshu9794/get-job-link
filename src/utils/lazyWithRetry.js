import { lazy } from "react";

const CHUNK_RELOAD_KEY = "gjl_chunk_reload_at";
const RELOAD_COOLDOWN_MS = 15000;

/**
 * Checks whether a thrown error represents a stale/missing dynamic ES module chunk after a deploy.
 */
export function isChunkLoadError(error) {
  const msg = String(error?.message || error || "").toLowerCase();
  return (
    msg.includes("failed to fetch dynamically imported module") ||
    msg.includes("importing a module script failed") ||
    msg.includes("error loading dynamically imported module") ||
    msg.includes("loading chunk") ||
    msg.includes("chunkloaderror")
  );
}

/**
 * Attempts a single safe page reload when a stale chunk is detected so the browser picks up the new manifest.
 * Uses a short sessionStorage cooldown to avoid infinite reload loops if offline.
 */
export function triggerStaleChunkReload() {
  if (typeof window === "undefined") return false;
  try {
    const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || "0");
    if (!lastReload || Date.now() - lastReload > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      window.location.reload();
      return true;
    }
  } catch {
    window.location.reload();
    return true;
  }
  return false;
}

/**
 * Wraps React.lazy with automatic stale-chunk detection and self-healing page reload.
 */
export function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (isChunkLoadError(error)) {
        const reloaded = triggerStaleChunkReload();
        if (reloaded) {
          // Hold suspense cleanly until reload completes instead of flashing an error screen
          return new Promise(() => {});
        }
      }
      throw error;
    }
  });
}
