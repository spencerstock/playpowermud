import assert from "node:assert/strict";
import test from "node:test";
import {
  mobileFitFontSize,
  normalizeDisplaySettings,
  MUD_HALF_LINE_COLS,
  MUD_LINE_COLS,
} from "./displaySettings.js";

test("normalizeDisplaySettings clamps and defaults", () => {
  const s = normalizeDisplaySettings({ fontSize: 99, fontMode: "manual", highContrast: true });
  assert.equal(s.fontSize, 24);
  assert.equal(s.fontMode, "manual");
  assert.equal(s.highContrast, true);
  assert.equal(s.whenEnabled, true);
});

test("mobileFitFontSize prefers full line when readable", () => {
  // Wide enough for 80 cols at ~12px+
  const fit = mobileFitFontSize({ widthPx: 80 * 0.62 * 14, minFontPx: 11 });
  assert.equal(fit.mode, "full");
  assert.equal(fit.targetCols, MUD_LINE_COLS);
  assert.ok(fit.fontSize >= 11);
});

test("mobileFitFontSize falls back to half line when full would be too small", () => {
  const fit = mobileFitFontSize({ widthPx: 280, minFontPx: 12, cellWidthFactor: 0.62 });
  assert.equal(fit.mode, "half");
  assert.equal(fit.targetCols, MUD_HALF_LINE_COLS);
  assert.ok(fit.fontSize >= 12);
});
