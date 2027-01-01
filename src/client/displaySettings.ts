/** Font size, mobile fit, high-contrast ANSI, and screen-reader-friendly options. */

export const DISPLAY_SETTINGS_LS = "playpowermud-display";

/** PowerMUD room prose wraps near 80 columns (see mapper/descriptionIntegrity). */
export const MUD_LINE_COLS = 80;
export const MUD_HALF_LINE_COLS = 40;

export const FONT_SIZE_MIN = 10;
export const FONT_SIZE_MAX = 24;
export const FONT_SIZE_DEFAULT = 14;
/** Default readable floor for auto mobile fit; adjustable in settings. */
export const MOBILE_MIN_FONT_DEFAULT = 11;

export type FontMode = "manual" | "mobile-fit";

export type DisplaySettings = {
  /** Manual xterm font size (px). Used on desktop, and on mobile when mode is manual. */
  fontSize: number;
  /**
   * On mobile, default is mobile-fit: size so a full 80-col line fits; if that would
   * drop below minFontSize, size for ~40 cols instead.
   */
  fontMode: FontMode;
  /** Readable floor for mobile-fit (px). */
  minFontSize: number;
  highContrast: boolean;
  screenReader: boolean;
  wakeLock: boolean;
  autoReconnect: boolean;
  whenEnabled: boolean;
};

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  fontSize: FONT_SIZE_DEFAULT,
  fontMode: "mobile-fit",
  minFontSize: MOBILE_MIN_FONT_DEFAULT,
  highContrast: false,
  screenReader: false,
  wakeLock: false,
  autoReconnect: false,
  whenEnabled: true,
};

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export function normalizeDisplaySettings(raw: unknown): DisplaySettings {
  const base = { ...DEFAULT_DISPLAY_SETTINGS };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const o = raw as Record<string, unknown>;
  if (typeof o.fontSize === "number" && Number.isFinite(o.fontSize)) {
    base.fontSize = clamp(Math.round(o.fontSize), FONT_SIZE_MIN, FONT_SIZE_MAX);
  }
  if (o.fontMode === "manual" || o.fontMode === "mobile-fit") base.fontMode = o.fontMode;
  if (typeof o.minFontSize === "number" && Number.isFinite(o.minFontSize)) {
    base.minFontSize = clamp(Math.round(o.minFontSize), FONT_SIZE_MIN, FONT_SIZE_MAX);
  }
  for (const key of ["highContrast", "screenReader", "wakeLock", "autoReconnect", "whenEnabled"] as const) {
    if (typeof o[key] === "boolean") base[key] = o[key];
  }
  return base;
}

export function loadDisplaySettings(storage: Pick<Storage, "getItem"> | null): DisplaySettings {
  try {
    const raw = storage?.getItem(DISPLAY_SETTINGS_LS);
    if (!raw) return { ...DEFAULT_DISPLAY_SETTINGS };
    return normalizeDisplaySettings(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_DISPLAY_SETTINGS };
  }
}

export function saveDisplaySettings(
  storage: Pick<Storage, "setItem"> | null,
  settings: DisplaySettings,
): void {
  try {
    storage?.setItem(DISPLAY_SETTINGS_LS, JSON.stringify(normalizeDisplaySettings(settings)));
  } catch {
    /* tab still uses in-memory settings */
  }
}

/**
 * Pick an xterm font size for the available terminal width.
 * Prefer a full MUD line (80 cols). If that font would be below `minFontPx`,
 * fall back to half-line (~40 cols) so text stays readable and wraps.
 */
export function mobileFitFontSize(opts: {
  widthPx: number;
  minFontPx: number;
  maxFontPx?: number;
  fullCols?: number;
  halfCols?: number;
  /** Approximate character cell width as a fraction of fontSize (monospace ≈ 0.6). */
  cellWidthFactor?: number;
}): { fontSize: number; targetCols: number; mode: "full" | "half" } {
  const fullCols = opts.fullCols ?? MUD_LINE_COLS;
  const halfCols = opts.halfCols ?? MUD_HALF_LINE_COLS;
  const factor = opts.cellWidthFactor ?? 0.62;
  const maxFont = opts.maxFontPx ?? FONT_SIZE_MAX;
  const width = Math.max(1, opts.widthPx);
  const minFont = clamp(opts.minFontPx, FONT_SIZE_MIN, FONT_SIZE_MAX);

  const sizeFor = (cols: number) => Math.floor(width / (cols * factor));
  const fullSize = clamp(sizeFor(fullCols), FONT_SIZE_MIN, maxFont);
  if (fullSize >= minFont) {
    return { fontSize: fullSize, targetCols: fullCols, mode: "full" };
  }
  const halfSize = clamp(sizeFor(halfCols), FONT_SIZE_MIN, maxFont);
  return { fontSize: Math.max(minFont, halfSize), targetCols: halfCols, mode: "half" };
}
