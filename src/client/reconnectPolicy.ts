/**
 * Opt-in automatic reconnect after network drops.
 * Never auto-logs in. Warns that a second login may conflict.
 */

export const RECONNECT_MIN_MS = 1_200;
export const RECONNECT_MAX_MS = 15_000;
export const RECONNECT_FACTOR = 1.5;

export function nextReconnectDelayMs(prev: number): number {
  if (prev <= 0) return RECONNECT_MIN_MS;
  return Math.min(RECONNECT_MAX_MS, Math.round(prev * RECONNECT_FACTOR));
}

/** Pause auto-reconnect when the last resolved command was `quit`. */
export function shouldPauseReconnectAfterCommands(commands: string[]): boolean {
  for (let i = commands.length - 1; i >= 0; i--) {
    const c = commands[i]!.trim().toLowerCase();
    if (!c) continue;
    return c === "quit";
  }
  return false;
}

export type ReconnectController = {
  enabled: boolean;
  /** True after a manual Disconnect — do not auto-retry until Connect. */
  manualClose: boolean;
  /** True after quit — stay offline until the player reconnects. */
  pausedAfterQuit: boolean;
  delayMs: number;
  timer: ReturnType<typeof setTimeout> | null;
  attempts: number;
  lastReason: string | null;
};

export function createReconnectController(): ReconnectController {
  return {
    enabled: false,
    manualClose: false,
    pausedAfterQuit: false,
    delayMs: 0,
    timer: null,
    attempts: 0,
    lastReason: null,
  };
}

export function clearReconnectTimer(ctrl: ReconnectController): void {
  if (ctrl.timer) clearTimeout(ctrl.timer);
  ctrl.timer = null;
}

export function resetReconnectBackoff(ctrl: ReconnectController): void {
  clearReconnectTimer(ctrl);
  ctrl.delayMs = 0;
  ctrl.attempts = 0;
}
