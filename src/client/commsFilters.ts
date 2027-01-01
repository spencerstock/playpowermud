import { isGroupChannelName } from "../game/socialLines.js";
import type { CommsEntry } from "../game/commsLogIngest.js";
import { readJsonPref, writeJsonPref } from "./prefs.js";

export const COMMS_FILTERS_LS = "playpowermud-comms-filters";

export type CommsFilterKind = "tell" | "say" | "shout" | "guild" | "group" | "emote";

export type CommsFilters = Record<CommsFilterKind, boolean> & {
  /** Opt-in: show `[dev]` / immortal channels under guild. */
  includeDev: boolean;
};

export const DEFAULT_COMMS_FILTERS: CommsFilters = {
  tell: true,
  say: true,
  shout: true,
  guild: true,
  group: true,
  emote: true,
  includeDev: false,
};

export function loadCommsFilters(): CommsFilters {
  return readJsonPref(COMMS_FILTERS_LS, DEFAULT_COMMS_FILTERS);
}

export function saveCommsFilters(next: CommsFilters): void {
  writeJsonPref(COMMS_FILTERS_LS, next);
}

export function entryMatchesCommsFilters(entry: CommsEntry, filters: CommsFilters): boolean {
  if (entry.kind === "tell") return filters.tell;
  if (entry.kind === "say") return filters.say;
  if (entry.kind === "shout") return filters.shout;
  if (entry.kind === "emote") return filters.emote;
  if (entry.kind === "channel") {
    if (isGroupChannelName(entry.channel)) return filters.group;
    return filters.guild;
  }
  return true;
}

/** Last non-You tell speaker for `/r` and click-to-reply. */
export function lastTellSender(entries: readonly CommsEntry[]): string | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]!;
    if (e.kind !== "tell") continue;
    if (e.speaker === "You") continue;
    return e.speaker;
  }
  return null;
}

/** Prefer the other party of a tell row for quick-reply. */
export function replyTargetForEntry(entry: CommsEntry): string | null {
  if (entry.kind === "tell") {
    if (entry.speaker === "You") return entry.target ?? null;
    return entry.speaker;
  }
  if (entry.speaker === "You") return null;
  return entry.speaker;
}
