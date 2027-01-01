import assert from "node:assert/strict";
import test from "node:test";
import {
  nextReconnectDelayMs,
  RECONNECT_MAX_MS,
  RECONNECT_MIN_MS,
  shouldPauseReconnectAfterCommands,
} from "./reconnectPolicy.js";

test("nextReconnectDelayMs grows and caps", () => {
  assert.equal(nextReconnectDelayMs(0), RECONNECT_MIN_MS);
  assert.ok(nextReconnectDelayMs(RECONNECT_MIN_MS) > RECONNECT_MIN_MS);
  let d = RECONNECT_MIN_MS;
  for (let i = 0; i < 20; i++) d = nextReconnectDelayMs(d);
  assert.equal(d, RECONNECT_MAX_MS);
});

test("shouldPauseReconnectAfterCommands looks at last non-empty", () => {
  assert.equal(shouldPauseReconnectAfterCommands(["remove gloves", "quit"]), true);
  assert.equal(shouldPauseReconnectAfterCommands(["quit", "look"]), false);
  assert.equal(shouldPauseReconnectAfterCommands(["look"]), false);
});
