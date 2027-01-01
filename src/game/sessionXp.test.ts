import assert from "node:assert/strict";
import test from "node:test";
import {
  createSessionXpState,
  noteSessionXp,
  noteSessionXpGainLine,
  sessionXpGained,
  sessionXpPerHour,
} from "./sessionXp.js";

test("session XP baselines on first reading", () => {
  const s = createSessionXpState();
  noteSessionXp(s, 1000, { character: "Ada", now: 0 });
  assert.equal(sessionXpGained(s), 0);
  noteSessionXp(s, 1250, { character: "Ada" });
  assert.equal(sessionXpGained(s), 250);
  assert.equal(sessionXpPerHour(s, 3_600_000), 250);
});

test("character change resets baseline", () => {
  const s = createSessionXpState();
  noteSessionXp(s, 1000, { character: "Ada" });
  noteSessionXp(s, 2000, { character: "Bob" });
  assert.equal(sessionXpGained(s), 0);
  assert.equal(s.baseline, 2000);
});

test("gain lines bump current", () => {
  const s = createSessionXpState();
  noteSessionXp(s, 100);
  assert.equal(noteSessionXpGainLine(s, "You gain 40 experience points."), 40);
  assert.equal(sessionXpGained(s), 40);
});
