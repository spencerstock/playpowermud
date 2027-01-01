import assert from "node:assert/strict";
import { test } from "node:test";
import { itemValueKey, parseCorpseCurrency, parseLootItemNames } from "./lootLines.js";

test("parseLootItemNames splits corpse loot", () => {
  const names = parseLootItemNames("You get a rusty dagger, an apple and 2 gold rings from the corpse of a goblin.\n");
  assert.deepEqual(names, ["rusty dagger", "apple", "gold rings", "gold rings"]);
});

test("parseCorpseCurrency", () => {
  assert.equal(parseCorpseCurrency("You get 42 drakaan from the corpse.\nYou get 3 drakaan\n"), 45);
});

test("itemValueKey strips articles", () => {
  assert.equal(itemValueKey("A Rusty Dagger [glow]"), "rusty dagger");
});
