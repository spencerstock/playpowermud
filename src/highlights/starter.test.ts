import assert from "node:assert/strict";
import { test } from "node:test";
import { applyHighlights, compileHighlights } from "./engine.js";
import { powerMudStarterHighlights, toHighlightRuleInputs } from "./starter.js";

test("PowerMUD starter set highlights danger and loot lines", () => {
  const compiled = compileHighlights(toHighlightRuleInputs(powerMudStarterHighlights()));
  const die = applyHighlights("You die.", compiled);
  assert.match(die, /\x1b\[/);
  const loot = applyHighlights("You get a rusty dagger.", compiled);
  assert.match(loot, /\x1b\[/);
  const plain = applyHighlights("The courtyard is quiet.", compiled);
  assert.equal(plain, "The courtyard is quiet.");
});
