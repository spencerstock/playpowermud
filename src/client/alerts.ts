import { readJsonPref, writeJsonPref } from "./prefs.js";

export const ALERTS_LS = "playpowermud-alerts";

export type AlertChannel = "notify" | "sound" | "vibrate";
export type AlertEvent = "tell" | "lowHealth" | "death" | "disconnect";

export type AlertSettings = Record<AlertEvent, Record<AlertChannel, boolean>> & {
  /** HP% at or below this triggers low-health (default 25). */
  lowHealthPct: number;
};

export const DEFAULT_ALERTS: AlertSettings = {
  tell: { notify: false, sound: false, vibrate: false },
  lowHealth: { notify: false, sound: false, vibrate: false },
  death: { notify: false, sound: false, vibrate: false },
  disconnect: { notify: false, sound: false, vibrate: false },
  lowHealthPct: 25,
};

export function loadAlerts(): AlertSettings {
  const raw = readJsonPref<AlertSettings>(ALERTS_LS, DEFAULT_ALERTS);
  return {
    ...DEFAULT_ALERTS,
    ...raw,
    tell: { ...DEFAULT_ALERTS.tell, ...raw.tell },
    lowHealth: { ...DEFAULT_ALERTS.lowHealth, ...raw.lowHealth },
    death: { ...DEFAULT_ALERTS.death, ...raw.death },
    disconnect: { ...DEFAULT_ALERTS.disconnect, ...raw.disconnect },
    lowHealthPct:
      typeof raw.lowHealthPct === "number" && raw.lowHealthPct > 0 && raw.lowHealthPct <= 100
        ? raw.lowHealthPct
        : DEFAULT_ALERTS.lowHealthPct,
  };
}

export function saveAlerts(next: AlertSettings): void {
  writeJsonPref(ALERTS_LS, next);
}

export type AlertFireDeps = {
  settings: AlertSettings;
  /** Document / window visibility — skip noisy alerts when focused (except death/disconnect). */
  documentHidden?: boolean;
  now?: () => number;
  notify?: (title: string, body: string) => void;
  sound?: () => void;
  vibrate?: () => void;
};

const lastFire = new Map<string, number>();

function throttle(key: string, ms: number, now: number): boolean {
  const prev = lastFire.get(key) ?? 0;
  if (now - prev < ms) return false;
  lastFire.set(key, now);
  return true;
}

function playBeep(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    osc.stop(ctx.currentTime + 0.2);
    void ctx.close?.();
  } catch {
    /* autoplay / unsupported */
  }
}

function vibratePulse(): void {
  try {
    navigator.vibrate?.(120);
  } catch {
    /* unsupported */
  }
}

async function browserNotify(title: string, body: string): Promise<void> {
  try {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") {
      await Notification.requestPermission();
    }
    if (Notification.permission !== "granted") return;
    new Notification(title, { body, silent: true });
  } catch {
    /* denied / insecure context */
  }
}

export function fireAlert(
  event: AlertEvent,
  opts: { title: string; body: string; force?: boolean },
  deps: AlertFireDeps,
): void {
  const channels = deps.settings[event];
  if (!channels) return;
  const now = deps.now?.() ?? Date.now();
  if (!opts.force && !throttle(`alert:${event}`, event === "lowHealth" ? 20_000 : 2_500, now)) return;
  const hidden = deps.documentHidden ?? (typeof document !== "undefined" ? document.hidden : false);
  // When the tab is focused, skip tell/low-health notify spam; death/disconnect still fire.
  const quietFocus = !hidden && (event === "tell" || event === "lowHealth");
  if (channels.notify && !quietFocus) {
    const fn = deps.notify ?? ((t, b) => void browserNotify(t, b));
    fn(opts.title, opts.body);
  }
  if (channels.sound) (deps.sound ?? playBeep)();
  if (channels.vibrate) (deps.vibrate ?? vibratePulse)();
}

/** Reset throttle map (tests). */
export function resetAlertThrottle(): void {
  lastFire.clear();
}
