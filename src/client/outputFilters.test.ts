import assert from "node:assert/strict";
import { test } from "node:test";
import { createOutputFilter, type OutputFilterSettings } from "./outputFilters.js";

test("collapseRepeatedPrompts hides consecutive identical prompts", () => {
  const settings: OutputFilterSettings = {
    collapseRepeatedPrompts: true,
    hideMatchingShouts: false,
    shoutPatterns: [],
    collapseRepeatedLines: false,
    repeatThreshold: 3,
  };
  const f = createOutputFilter(() => settings);
  const a = f.filterChunk("[HP: 10(100) SP: 5(50)]\n");
  const b = f.filterChunk("[HP: 10(100) SP: 5(50)]\n");
  const c = f.filterChunk("[HP: 10(100) SP: 5(50)]\n");
  assert.match(a, /HP/);
  assert.equal(b, "");
  assert.equal(c, "");
});

test("hideMatchingShouts replaces matched shout lines", () => {
  const settings: OutputFilterSettings = {
    collapseRepeatedPrompts: false,
    hideMatchingShouts: true,
    shoutPatterns: ["auction"],
    collapseRepeatedLines: false,
    repeatThreshold: 3,
  };
  const f = createOutputFilter(() => settings);
  const out = f.filterChunk("Bob shouts auction: rare sword\n");
  assert.match(out, /hidden shout/i);
  const keep = f.filterChunk("Bob shouts hello everyone\n");
  assert.match(keep, /hello everyone/);
});
