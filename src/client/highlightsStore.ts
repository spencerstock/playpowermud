import type { HighlightRuleDef } from "../highlights/starter.js";
import { powerMudStarterHighlights } from "../highlights/starter.js";
import { readBoolPref, readJsonPref, writeBoolPref, writeJsonPref } from "./prefs.js";

export const HIGHLIGHTS_ENABLED_LS = "playpowermud-highlights-enabled";
export const HIGHLIGHTS_RULES_LS = "playpowermud-highlights";
export const HIGHLIGHT_PLAYER_NAMES_LS = "playpowermud-highlight-player-names";

export function highlightsEnabled(): boolean {
  return readBoolPref(HIGHLIGHTS_ENABLED_LS, true);
}

export function setHighlightsEnabled(on: boolean): void {
  writeBoolPref(HIGHLIGHTS_ENABLED_LS, on);
}

export function highlightPlayerNamesEnabled(): boolean {
  return readBoolPref(HIGHLIGHT_PLAYER_NAMES_LS, true);
}

export function setHighlightPlayerNamesEnabled(on: boolean): void {
  writeBoolPref(HIGHLIGHT_PLAYER_NAMES_LS, on);
}

export function loadHighlightRules(): HighlightRuleDef[] {
  const starter = powerMudStarterHighlights();
  const saved = readJsonPref<{ rules?: HighlightRuleDef[] }>(HIGHLIGHTS_RULES_LS, {});
  if (!Array.isArray(saved.rules) || !saved.rules.length) return starter;
  const byId = new Map(saved.rules.map((r) => [r.id, r]));
  const merged: HighlightRuleDef[] = [];
  for (const s of starter) {
    const over = byId.get(s.id);
    merged.push(over ? { ...s, ...over, builtin: true, regexSource: s.regexSource, category: s.category } : s);
    byId.delete(s.id);
  }
  for (const extra of byId.values()) {
    if (extra.builtin) continue;
    merged.push(extra);
  }
  return merged;
}

export function saveHighlightRules(rules: HighlightRuleDef[]): void {
  writeJsonPref(HIGHLIGHTS_RULES_LS, { rules });
}

export const TIMESTAMPS_LS = "playpowermud-timestamps";

export function timestampsEnabled(): boolean {
  return readBoolPref(TIMESTAMPS_LS, false);
}

export function setTimestampsEnabled(on: boolean): void {
  writeBoolPref(TIMESTAMPS_LS, on);
}

export function formatLineTimestamp(at = Date.now()): string {
  return new Date(at).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

/** Prefix each output line with a dim timestamp (display only). */
export function applyTimestamps(text: string, enabled: boolean, now = Date.now): string {
  if (!enabled || !text) return text;
  const stamp = `\x1b[90m${formatLineTimestamp(now())}\x1b[0m `;
  const endsNl = text.endsWith("\n");
  const parts = text.split("\n");
  if (endsNl) parts.pop();
  const out = parts.map((line) => (line.length ? stamp + line : line)).join("\n");
  return endsNl ? `${out}\n` : out;
}
