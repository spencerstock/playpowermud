import { stripAnsi } from "../session/scrollback.js";
import { readJsonPref, writeJsonPref } from "./prefs.js";

export const OUTPUT_FILTERS_LS = "playpowermud-output-filters";

export type OutputFilterSettings = {
  /** Collapse consecutive identical prompts into one + a count marker. */
  collapseRepeatedPrompts: boolean;
  /** Hide shouts matching user patterns (display only; full text still logged). */
  hideMatchingShouts: boolean;
  /** One pattern per line; substring or /regex/i. */
  shoutPatterns: string[];
  /** Collapse N+ identical consecutive lines. */
  collapseRepeatedLines: boolean;
  repeatThreshold: number;
};

export const DEFAULT_OUTPUT_FILTERS: OutputFilterSettings = {
  collapseRepeatedPrompts: false,
  hideMatchingShouts: false,
  shoutPatterns: [],
  collapseRepeatedLines: false,
  repeatThreshold: 3,
};

export function loadOutputFilters(): OutputFilterSettings {
  const raw = readJsonPref(OUTPUT_FILTERS_LS, DEFAULT_OUTPUT_FILTERS);
  return {
    ...DEFAULT_OUTPUT_FILTERS,
    ...raw,
    shoutPatterns: Array.isArray(raw.shoutPatterns) ? raw.shoutPatterns.map(String) : [],
    repeatThreshold:
      typeof raw.repeatThreshold === "number" && raw.repeatThreshold >= 2 ? Math.floor(raw.repeatThreshold) : 3,
  };
}

export function saveOutputFilters(next: OutputFilterSettings): void {
  writeJsonPref(OUTPUT_FILTERS_LS, next);
}

const PROMPT_LINE =
  /^(?:\x1b\[[0-9;?]*[A-Za-z])*(?:\[\s*HP\s*:|\(hp:|hp:)/i;

function isPromptPlain(plain: string): boolean {
  const t = plain.trim();
  if (!t) return false;
  return PROMPT_LINE.test(t) || /^>\s*$/.test(t);
}

function isShoutPlain(plain: string): boolean {
  return /\bshouts?\b/i.test(plain);
}

function compileUserPatterns(patterns: string[]): RegExp[] {
  const out: RegExp[] = [];
  for (const raw of patterns) {
    const p = raw.trim();
    if (!p) continue;
    const m = p.match(/^\/(.+)\/([a-z]*)$/i);
    try {
      out.push(m ? new RegExp(m[1]!, m[2] || "i") : new RegExp(escapeRe(p), "i"));
    } catch {
      /* bad pattern — ignore */
    }
  }
  return out;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type OutputFilterState = {
  filterChunk: (text: string) => string;
  reset: () => void;
};

/**
 * Display-only filter. Collapses repeats and optionally hides shout lines.
 * The full unfiltered text should still go to the saved session log.
 */
export function createOutputFilter(getSettings: () => OutputFilterSettings): OutputFilterState {
  let lastPlain = "";
  let lastWasPrompt = false;
  let repeatCount = 0;
  let partial = "";

  function emitCollapsed(plain: string): string {
    if (repeatCount <= 1) return "";
    const n = repeatCount;
    repeatCount = 1;
    if (lastWasPrompt) return `\x1b[90m[…] prompt ×${n}\x1b[0m\n`;
    const short = plain.length > 60 ? `${plain.slice(0, 57)}…` : plain;
    return `\x1b[90m[…] repeated ×${n}: ${short}\x1b[0m\n`;
  }

  function handleLine(rawLine: string, settings: OutputFilterSettings): string {
    const plain = stripAnsi(rawLine).replace(/\r/g, "");
    const trimmed = plain.trimEnd();
    if (!trimmed) return rawLine.endsWith("\n") ? "\n" : rawLine;

    if (settings.hideMatchingShouts && isShoutPlain(trimmed)) {
      const pats = compileUserPatterns(settings.shoutPatterns);
      if (pats.length && pats.some((re) => re.test(trimmed))) {
        return `\x1b[90m[hidden shout]\x1b[0m\n`;
      }
    }

    const prompt = isPromptPlain(trimmed);
    const same = trimmed === lastPlain;
    const collapsePrompts = settings.collapseRepeatedPrompts && prompt && lastWasPrompt && same;
    const collapseLines =
      settings.collapseRepeatedLines && same && !prompt && repeatCount + 1 >= settings.repeatThreshold;

    if (collapsePrompts || (same && (prompt ? settings.collapseRepeatedPrompts : settings.collapseRepeatedLines))) {
      repeatCount += 1;
      if (collapsePrompts || collapseLines || (prompt && settings.collapseRepeatedPrompts && repeatCount > 1)) {
        return "";
      }
    } else {
      const marker = emitCollapsed(lastPlain);
      lastPlain = trimmed;
      lastWasPrompt = prompt;
      repeatCount = 1;
      return marker + (rawLine.endsWith("\n") ? rawLine : `${rawLine}\n`);
    }
    return "";
  }

  return {
    filterChunk(text: string) {
      if (!text) return "";
      const settings = getSettings();
      if (
        !settings.collapseRepeatedPrompts &&
        !settings.collapseRepeatedLines &&
        !(settings.hideMatchingShouts && settings.shoutPatterns.some((p) => p.trim()))
      ) {
        return text;
      }
      const work = partial + text;
      const endsNl = work.endsWith("\n");
      const parts = work.split("\n");
      // `a\n`.split("\n") → ["a", ""]; drop the trailing empty when the chunk ended in `\n`.
      if (endsNl) {
        partial = "";
        if (parts.length && parts[parts.length - 1] === "") parts.pop();
      } else {
        partial = parts.pop() ?? "";
      }
      let out = "";
      for (const line of parts) {
        out += handleLine(`${line}\n`, settings);
      }
      return out;
    },
    reset() {
      lastPlain = "";
      lastWasPrompt = false;
      repeatCount = 0;
      partial = "";
    },
  };
}
