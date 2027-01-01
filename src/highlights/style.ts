export type HighlightStyle = {
  fg?: string;
  bg?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

const HIGHLIGHT_COLORS: Record<string, string> = {
  black: "#555753",
  white: "#eeeeec",
  red: "#ef2929",
  green: "#8ae234",
  blue: "#729fcf",
  yellow: "#fce94f",
  cyan: "#34e2e2",
  magenta: "#ad7fa8",
  purple: "#ad7fa8",
};

/** Parse Link.cfg `:highlight` style field (e.g. `bold red underline`). */
export function parseLinkHighlightStyle(spec: string): HighlightStyle {
  const tokens = spec.toLowerCase().split(/\s+/).filter(Boolean);
  const style: HighlightStyle = {};

  for (const token of tokens) {
    if (token === "bold") {
      style.bold = true;
      continue;
    }
    if (token === "italics" || token === "italic") {
      style.italic = true;
      continue;
    }
    if (token === "underline") {
      style.underline = true;
      continue;
    }
    if (token.endsWith("_background")) {
      const color = token.replace("_background", "");
      style.bg = HIGHLIGHT_COLORS[color] ?? style.bg;
      continue;
    }
    if (HIGHLIGHT_COLORS[token]) {
      style.fg = HIGHLIGHT_COLORS[token];
    }
  }

  return style;
}

export function mudletHexToStyle(fg: string, bg: string): HighlightStyle {
  const norm = (h: string) => {
    const x = h.trim().toLowerCase();
    if (x === "#000000" || x === "#ff000000") return undefined;
    if (x.length === 9 && x.startsWith("#ff")) return `#${x.slice(3)}`;
    return x;
  };
  const style: HighlightStyle = {};
  const nfg = norm(fg);
  const nbg = norm(bg);
  if (nfg) style.fg = nfg;
  if (nbg && nbg !== "#000000") style.bg = nbg;
  return style;
}
