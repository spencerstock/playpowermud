import type { HighlightStyle } from "./style.js";

export type CompiledHighlight = {
  regexSource: string;
  style: HighlightStyle;
  re: RegExp;
  /**
   * Fast path for Mudlet/zMUD `.*foo.*` rules. A leading `.*` makes a global scan
   * retry from every column, which is quadratic per line. `probe` (the pattern
   * without that `.*`) finds the line, then `sticky` (the full pattern) runs once
   * at that line's start and gives the same match `re` would.
   */
  scan?: { probe: RegExp; sticky: RegExp };
};

export type HighlightRuleInput = {
  regexSource: string;
  active: boolean;
  style: HighlightStyle;
};

function parseRuleSource(regexSource: string): { src: string; flags: string } {
  let src = regexSource;
  let flags = "";
  while (src.startsWith("(?") && src.includes(")")) {
    const end = src.indexOf(")");
    const mod = src.slice(2, end);
    src = src.slice(end + 1);
    if (mod === "i") flags += "i";
    else if (mod === "s") flags += "s";
    else if (mod === "is" || mod === "si") flags += "is";
  }
  return { src, flags };
}

/** Mudlet/Link patterns often prefix `(?i)`; JavaScript uses the `i` flag instead. */
export function compileHighlightRule(regexSource: string): RegExp {
  const { src, flags } = parseRuleSource(regexSource);
  return new RegExp(src, flags.includes("g") ? flags : `${flags}g`);
}

/** True when `src` has a `|` outside any group or character class. */
function hasTopLevelAlternation(src: string): boolean {
  let depth = 0;
  let inClass = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (inClass) {
      if (ch === "]") inClass = false;
      continue;
    }
    if (ch === "[") inClass = true;
    else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "|" && depth === 0) return true;
  }
  return false;
}

function compileLeadingDotStarScan(regexSource: string): CompiledHighlight["scan"] {
  const { src, flags } = parseRuleSource(regexSource);
  // With `s`, `.` crosses lines and the line-start argument no longer holds.
  if (flags.includes("s") || !src.startsWith(".*")) return undefined;
  const core = src.slice(2);
  if (!core || "*+?{".includes(core[0]!)) return undefined;
  if (hasTopLevelAlternation(core)) return undefined;
  const base = flags.replace(/[gy]/g, "");
  try {
    return { probe: new RegExp(core, `${base}g`), sticky: new RegExp(src, `${base}y`) };
  } catch {
    return undefined;
  }
}

export function compileHighlights(rules: HighlightRuleInput[]): CompiledHighlight[] {
  return rules
    .filter((r) => r.active)
    .map((rule) => ({
      regexSource: rule.regexSource,
      style: rule.style,
      re: compileHighlightRule(rule.regexSource),
      scan: compileLeadingDotStarScan(rule.regexSource),
    }));
}

/** Characters JavaScript `.` refuses without the `s` flag. */
function isDotExcluded(code: number): boolean {
  return code === 10 || code === 13 || code === 0x2028 || code === 0x2029;
}

/**
 * Calls `onMatch(start, end)` for each match the global `re` loop would produce
 * (empty matches skipped, same as before).
 */
function forEachHighlightMatch(
  rule: CompiledHighlight,
  plain: string,
  onMatch: (start: number, end: number) => void,
): void {
  const scan = rule.scan;
  let from = 0;
  if (scan) {
    const { probe, sticky } = scan;
    while (from <= plain.length) {
      probe.lastIndex = from;
      const hit = probe.exec(plain);
      if (!hit) return;
      // The full pattern's leftmost match starts at the beginning of the probe hit's line:
      // every column before the hit on that line is `.`-matchable, and no earlier line has a hit.
      let lineStart = hit.index;
      while (lineStart > from && !isDotExcluded(plain.charCodeAt(lineStart - 1))) lineStart--;
      sticky.lastIndex = lineStart;
      const m = sticky.exec(plain);
      if (!m) break; // Unexpected (exotic pattern); finish with the plain scan below.
      if (m[0].length === 0) {
        from = m.index + 1;
        continue;
      }
      onMatch(m.index, m.index + m[0].length);
      from = m.index + m[0].length;
    }
  }
  const re = rule.re;
  re.lastIndex = from;
  let m: RegExpExecArray | null;
  while ((m = re.exec(plain)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex += 1;
      continue;
    }
    onMatch(m.index, m.index + m[0].length);
  }
}

type MudSgrState = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  fg?: number;
  fg256?: number;
  fgRgb?: [number, number, number];
  bg?: number;
  bg256?: number;
  bgRgb?: [number, number, number];
};

function defaultMudSgr(): MudSgrState {
  return { bold: false, italic: false, underline: false };
}

function resetMudSgr(s: MudSgrState): void {
  s.bold = false;
  s.italic = false;
  s.underline = false;
  s.fg = undefined;
  s.fg256 = undefined;
  s.fgRgb = undefined;
  s.bg = undefined;
  s.bg256 = undefined;
  s.bgRgb = undefined;
}

function applyMudSgrParam(s: MudSgrState, code: number, params: number[], idx: number): number {
  if (code === 0) {
    resetMudSgr(s);
    return idx;
  }
  if (code === 1) {
    s.bold = true;
    return idx;
  }
  if (code === 3) {
    s.italic = true;
    return idx;
  }
  if (code === 4) {
    s.underline = true;
    return idx;
  }
  if (code === 22) {
    s.bold = false;
    return idx;
  }
  if (code === 23) {
    s.italic = false;
    return idx;
  }
  if (code === 24) {
    s.underline = false;
    return idx;
  }
  if (code === 39) {
    s.fg = undefined;
    s.fg256 = undefined;
    s.fgRgb = undefined;
    return idx;
  }
  if (code === 49) {
    s.bg = undefined;
    s.bg256 = undefined;
    s.bgRgb = undefined;
    return idx;
  }
  if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) {
    s.fg = code;
    s.fg256 = undefined;
    s.fgRgb = undefined;
    return idx;
  }
  if ((code >= 40 && code <= 47) || (code >= 100 && code <= 107)) {
    s.bg = code;
    s.bg256 = undefined;
    s.bgRgb = undefined;
    return idx;
  }
  if (code === 38 && params[idx] === 5 && params[idx + 1] !== undefined) {
    s.fg = undefined;
    s.fgRgb = undefined;
    s.fg256 = params[idx + 1]!;
    return idx + 2;
  }
  if (
    code === 38 &&
    params[idx] === 2 &&
    params[idx + 1] !== undefined &&
    params[idx + 2] !== undefined &&
    params[idx + 3] !== undefined
  ) {
    s.fg = undefined;
    s.fg256 = undefined;
    s.fgRgb = [params[idx + 1]!, params[idx + 2]!, params[idx + 3]!];
    return idx + 4;
  }
  if (code === 48 && params[idx] === 5 && params[idx + 1] !== undefined) {
    s.bg = undefined;
    s.bgRgb = undefined;
    s.bg256 = params[idx + 1]!;
    return idx + 2;
  }
  if (
    code === 48 &&
    params[idx] === 2 &&
    params[idx + 1] !== undefined &&
    params[idx + 2] !== undefined &&
    params[idx + 3] !== undefined
  ) {
    s.bg = undefined;
    s.bg256 = undefined;
    s.bgRgb = [params[idx + 1]!, params[idx + 2]!, params[idx + 3]!];
    return idx + 4;
  }
  return idx;
}

function applyMudSgr(s: MudSgrState, params: number[]): void {
  if (params.length === 0) params = [0];
  let i = 0;
  while (i < params.length) {
    const code = params[i]!;
    if (code === 38 || code === 48) {
      i = applyMudSgrParam(s, code, params, i + 1);
      continue;
    }
    i = applyMudSgrParam(s, code, params, i) + 1;
  }
}

/** Encode active MUD SGR (eset channel colors, combat ANSI, etc.) for re-applying after a highlight. */
export function mudSgrToAnsi(state: MudSgrState): string {
  const codes: number[] = [];
  if (state.bold) codes.push(1);
  if (state.italic) codes.push(3);
  if (state.underline) codes.push(4);
  if (state.fgRgb) codes.push(38, 2, ...state.fgRgb);
  else if (state.fg256 !== undefined) codes.push(38, 5, state.fg256);
  else if (state.fg !== undefined) codes.push(state.fg);
  if (state.bgRgb) codes.push(48, 2, ...state.bgRgb);
  else if (state.bg256 !== undefined) codes.push(48, 5, state.bg256);
  else if (state.bg !== undefined) codes.push(state.bg);
  if (codes.length === 0) return "";
  return `\x1b[${codes.join(";")}m`;
}

/** Plain-text index → index in original string (ANSI bytes omitted). */
export function stripAnsiWithMap(text: string): { plain: string; toOriginal: number[] } {
  const { plain, toOriginal } = stripAnsiWithMapAndSgr(text);
  return { plain, toOriginal };
}

/** Like stripAnsiWithMap, plus MUD SGR to restore after hub highlight overlays. */
export function stripAnsiWithMapAndSgr(text: string): {
  plain: string;
  toOriginal: number[];
  sgrBefore: string[];
} {
  const toOriginal: number[] = [];
  const sgrBefore: string[] = [];
  const parts: string[] = [];
  const state = defaultMudSgr();
  // Re-encode only when an SGR sequence changes the state, not once per character.
  let sgr = "";
  for (let i = 0; i < text.length; ) {
    const esc = text.indexOf("\x1b[", i);
    const runEnd = esc === -1 ? text.length : esc;
    if (runEnd > i) {
      parts.push(text.slice(i, runEnd));
      for (let k = i; k < runEnd; k++) {
        sgrBefore.push(sgr);
        toOriginal.push(k);
      }
      i = runEnd;
      continue;
    }
    let j = i + 2;
    while (j < text.length && text[j]! >= "\x30" && text[j]! <= "\x3f") j++;
    while (j < text.length && text[j]! >= "\x20" && text[j]! <= "\x2f") j++;
    if (j < text.length && text[j] === "m") {
      const body = text.slice(i + 2, j);
      const params =
        body === "" ? [0] : body.split(";").map((p) => Number.parseInt(p, 10)).map((n) => (Number.isNaN(n) ? 0 : n));
      applyMudSgr(state, params);
      sgr = mudSgrToAnsi(state);
      i = j + 1;
      continue;
    }
    if (j < text.length) j++;
    i = j;
  }
  return { plain: parts.join(""), toOriginal, sgrBefore };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  let h = hex.trim().toLowerCase();
  if (h.startsWith("#")) h = h.slice(1);
  if (h.length === 8) h = h.slice(2);
  if (h.length !== 6) return null;
  const n = Number.parseInt(h, 16);
  if (Number.isNaN(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function styleToAnsi(style: HighlightStyle): { open: string; close: string } {
  const codes: number[] = [];
  if (style.bold) codes.push(1);
  if (style.italic) codes.push(3);
  if (style.underline) codes.push(4);
  const fg = style.fg ? hexToRgb(style.fg) : null;
  const bg = style.bg ? hexToRgb(style.bg) : null;
  if (fg) codes.push(38, 2, fg.r, fg.g, fg.b);
  if (bg) codes.push(48, 2, bg.r, bg.g, bg.b);
  if (codes.length === 0) return { open: "", close: "" };
  const closeCodes: number[] = [];
  if (fg) closeCodes.push(39);
  if (bg) closeCodes.push(49);
  if (style.bold) closeCodes.push(22);
  if (style.italic) closeCodes.push(23);
  if (style.underline) closeCodes.push(24);
  const close = closeCodes.length ? `\x1b[${closeCodes.join(";")}m` : "";
  return { open: `\x1b[${codes.join(";")}m`, close };
}

function styleActive(style: HighlightStyle | null): style is HighlightStyle {
  if (!style) return false;
  return Boolean(style.fg || style.bg || style.bold || style.italic || style.underline);
}

function stylesEqual(a: HighlightStyle | null, b: HighlightStyle | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.fg === b.fg &&
    a.bg === b.bg &&
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline
  );
}

/** Apply highlight rules; later rules override earlier on overlapping text. */
export function applyHighlights(text: string, compiled: CompiledHighlight[]): string {
  if (!text || compiled.length === 0) return text;

  const { plain, toOriginal, sgrBefore } = stripAnsiWithMapAndSgr(text);
  if (!plain) return text;

  /** Allocated on the first match; most chunks match nothing and return `text` untouched. */
  let styleAt: (HighlightStyle | null)[] | null = null;

  for (const rule of compiled) {
    forEachHighlightMatch(rule, plain, (start, end) => {
      styleAt ??= new Array<HighlightStyle | null>(plain.length).fill(null);
      styleAt.fill(rule.style, start, end);
    });
  }
  if (!styleAt) return text;
  const styles: (HighlightStyle | null)[] = styleAt;

  let out = "";
  let segStart = 0;
  let current: HighlightStyle | null = null;

  const flushSeg = (end: number) => {
    if (end <= segStart) return;
    const oEndIdx = toOriginal[end - 1];
    const oSegStart = toOriginal[segStart];
    if (oSegStart === undefined || oEndIdx === undefined) return;
    const leadingAnsi = segStart === 0 ? text.slice(0, oSegStart) : "";
    const chunk = text.slice(oSegStart, oEndIdx + 1);
    if (styleActive(current)) {
      const { open, close } = styleToAnsi(current);
      out += leadingAnsi + open + chunk + close;
    } else if (segStart === 0) {
      out += text.slice(0, oEndIdx + 1);
    } else {
      out += sgrBefore[segStart]! + chunk;
    }
    segStart = end;
  };

  for (let i = 0; i <= plain.length; i++) {
    const nextStyle = i < plain.length ? styles[i]! : null;
    if (!stylesEqual(current, nextStyle)) {
      flushSeg(i);
      current = nextStyle;
    }
  }

  // When no highlight matched, style never changes and the loop never flushes.
  flushSeg(plain.length);

  const lastPlainIdx = toOriginal[plain.length - 1];
  if (lastPlainIdx !== undefined) {
    const tail = text.slice(lastPlainIdx + 1);
    if (tail) out += tail;
  }

  return out;
}
