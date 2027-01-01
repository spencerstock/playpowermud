/** PWA registration, screen wake lock, and persistent-storage request. */

export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (typeof navigator.storage.persisted === "function") {
      const already = await navigator.storage.persisted();
      if (already) return true;
    }
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function registerServiceWorker(): Promise<boolean> {
  try {
    if (!("serviceWorker" in navigator)) return false;
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    return true;
  } catch {
    return false;
  }
}

type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener?: (type: string, fn: () => void) => void };

let wakeLock: WakeLockSentinelLike | null = null;

export async function setScreenWakeLock(on: boolean): Promise<boolean> {
  try {
    if (!on) {
      await wakeLock?.release();
      wakeLock = null;
      return false;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock?.request) return false;
    if (document.visibilityState !== "visible") return false;
    wakeLock = await nav.wakeLock.request("screen");
    wakeLock.addEventListener?.("release", () => {
      wakeLock = null;
    });
    return true;
  } catch {
    wakeLock = null;
    return false;
  }
}

/** Re-request wake lock after the tab becomes visible again. */
export function bindWakeLockVisibility(enabled: () => boolean): () => void {
  const onVis = () => {
    if (document.visibilityState === "visible" && enabled()) void setScreenWakeLock(true);
  };
  document.addEventListener("visibilitychange", onVis);
  return () => document.removeEventListener("visibilitychange", onVis);
}
