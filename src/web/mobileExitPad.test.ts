import assert from "node:assert/strict";
import test from "node:test";
import { exitPadLabel, sortExitsForPad } from "./mobileExitPad.js";

test("sortExitsForPad orders compass then named", () => {
  assert.deepEqual(sortExitsForPad(["portal", "s", "n", "u", "N"]), ["n", "s", "u", "portal"]);
});

test("exitPadLabel shortens compass", () => {
  assert.equal(exitPadLabel("nw"), "NW");
  assert.equal(exitPadLabel("portal"), "portal");
});
