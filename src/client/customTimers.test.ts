import assert from "node:assert/strict";
import test from "node:test";
import {
  addCustomTimer,
  parseSlashTimerLine,
  parseTimerDuration,
  dueTimers,
} from "./customTimers.js";

test("parseTimerDuration accepts seconds and h/m/s", () => {
  assert.equal(parseTimerDuration("90"), 90);
  assert.equal(parseTimerDuration("1h30m"), 5400);
  assert.equal(parseTimerDuration("5m"), 300);
  assert.equal(parseTimerDuration("bad"), null);
});

test("parseSlashTimerLine shapes", () => {
  assert.deepEqual(parseSlashTimerLine("/timer"), { kind: "list" });
  assert.deepEqual(parseSlashTimerLine("/timer clear"), { kind: "clear" });
  assert.deepEqual(parseSlashTimerLine("/timer stoneskin 600"), {
    kind: "add",
    label: "stoneskin",
    seconds: 600,
  });
  assert.equal(parseSlashTimerLine("/timers")?.kind, undefined);
});

test("add and due timers", () => {
  const now = 10_000;
  const res = addCustomTimer([], "buff", 2, now);
  assert.ok("added" in res);
  assert.equal(dueTimers(res.timers, now).length, 0);
  assert.equal(dueTimers(res.timers, now + 2500).length, 1);
});
