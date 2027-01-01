import assert from "node:assert/strict";
import test from "node:test";
import { isSlashStopLine } from "./slashStop.js";

test("isSlashStopLine matches /stop only", () => {
  assert.equal(isSlashStopLine("/stop"), true);
  assert.equal(isSlashStopLine("  /STOP  "), true);
  assert.equal(isSlashStopLine("/stop now"), false);
  assert.equal(isSlashStopLine("/stopping"), false);
  assert.equal(isSlashStopLine("stop"), false);
});
