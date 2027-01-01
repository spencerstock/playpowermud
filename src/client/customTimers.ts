/** Player-started notify-only timers (buffs, cooldowns, respawns). Never send commands. */

export const CUSTOM_TIMERS_LS = "playpowermud-timers";
const MAX_TIMERS = 24;
const MAX_LABEL = 40;
const MAX_SECONDS = 24 * 60 * 60;

export type CustomTimer = {
  id: string;
  label: string;
  /** Epoch ms when the timer fires. */
  until: number;
  /** Original duration in seconds (for display). */
  seconds: number;
  notified?: boolean;
};

export type CustomTimerStorage = Pick<Storage, "getItem" | "setItem">;

function cleanLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_LABEL);
}

function newId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeTimers(raw: unknown, now = Date.now()): CustomTimer[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { timers?: unknown }).timers)
      ? (raw as { timers: unknown[] }).timers
      : [];
  const out: CustomTimer[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const id = typeof o.id === "string" && o.id ? o.id.slice(0, 80) : newId();
    const label = cleanLabel(o.label) || "Timer";
    const until = typeof o.until === "number" && Number.isFinite(o.until) ? o.until : 0;
    const seconds =
      typeof o.seconds === "number" && Number.isFinite(o.seconds)
        ? Math.max(1, Math.min(MAX_SECONDS, Math.round(o.seconds)))
        : Math.max(1, Math.round((until - now) / 1000));
    if (!until || until <= now - 60_000) continue;
    out.push({ id, label, until, seconds, notified: o.notified === true });
    if (out.length >= MAX_TIMERS) break;
  }
  return out.sort((a, b) => a.until - b.until);
}

export function loadCustomTimers(storage: CustomTimerStorage | null, now = Date.now()): CustomTimer[] {
  try {
    const raw = storage?.getItem(CUSTOM_TIMERS_LS);
    if (!raw) return [];
    return normalizeTimers(JSON.parse(raw) as unknown, now);
  } catch {
    return [];
  }
}

export function saveCustomTimers(storage: CustomTimerStorage | null, timers: CustomTimer[]): void {
  try {
    storage?.setItem(CUSTOM_TIMERS_LS, JSON.stringify({ timers: normalizeTimers(timers) }));
  } catch {
    /* in-memory still works */
  }
}

export function parseTimerDuration(text: string): number | null {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  const m = /^(?:(\d+)\s*h(?:ours?)?)?(?:\s*(\d+)\s*m(?:in(?:utes?)?)?)?(?:\s*(\d+)\s*s(?:ec(?:onds?)?)?)?$/.exec(t);
  if (m && (m[1] || m[2] || m[3])) {
    const h = Number(m[1] ?? 0);
    const min = Number(m[2] ?? 0);
    const sec = Number(m[3] ?? 0);
    const total = h * 3600 + min * 60 + sec;
    return total > 0 && total <= MAX_SECONDS ? total : null;
  }
  if (/^\d+(?:\.\d+)?$/.test(t)) {
    const sec = Math.round(Number(t));
    return sec > 0 && sec <= MAX_SECONDS ? sec : null;
  }
  return null;
}

/** `/timer [label] <duration>` — duration as seconds or 1h30m / 90s. */
export function parseSlashTimerLine(
  text: string,
):
  | { kind: "list" }
  | { kind: "clear" }
  | { kind: "cancel"; idOrLabel: string }
  | { kind: "add"; label: string; seconds: number }
  | { kind: "error"; reason: string }
  | null {
  const trimmed = text.trim();
  if (!/^\/timer\b/i.test(trimmed)) return null;
  const rest = trimmed.replace(/^\/timer\b/i, "").trim();
  if (!rest || /^list$/i.test(rest)) return { kind: "list" };
  if (/^(?:clear|cancel\s+all)$/i.test(rest)) return { kind: "clear" };
  const cancel = /^cancel\s+(.+)$/i.exec(rest);
  if (cancel) return { kind: "cancel", idOrLabel: cancel[1]!.trim() };

  const parts = rest.split(/\s+/);
  // Last token is duration; preceding words are the label.
  const durationToken = parts[parts.length - 1]!;
  const seconds = parseTimerDuration(durationToken);
  if (seconds == null) {
    return {
      kind: "error",
      reason: "Usage: /timer [label] SECONDS — e.g. /timer stoneskin 600 or /timer 5m",
    };
  }
  const label = parts.length > 1 ? parts.slice(0, -1).join(" ").slice(0, MAX_LABEL) : "Timer";
  return { kind: "add", label, seconds };
}

export function isSlashTimerManageLine(text: string): boolean {
  return parseSlashTimerLine(text) != null;
}

export function addCustomTimer(
  timers: CustomTimer[],
  label: string,
  seconds: number,
  now = Date.now(),
): { timers: CustomTimer[]; added: CustomTimer } | { error: string } {
  if (timers.length >= MAX_TIMERS) return { error: `At most ${MAX_TIMERS} timers.` };
  const sec = Math.max(1, Math.min(MAX_SECONDS, Math.round(seconds)));
  const added: CustomTimer = {
    id: newId(),
    label: cleanLabel(label) || "Timer",
    seconds: sec,
    until: now + sec * 1000,
  };
  return { timers: normalizeTimers([...timers, added], now), added };
}

export function cancelCustomTimer(timers: CustomTimer[], idOrLabel: string): CustomTimer[] {
  const q = idOrLabel.trim().toLowerCase();
  const next = timers.filter((t) => t.id !== idOrLabel && t.label.toLowerCase() !== q);
  return next;
}

export function secondsLeft(until: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export function dueTimers(timers: CustomTimer[], now = Date.now()): CustomTimer[] {
  return timers.filter((t) => !t.notified && t.until <= now);
}
