import assert from "node:assert/strict";
import { test } from "node:test";
import { enrichMudDisplay } from "./mudDisplayEnrich.js";
import { SkillTrainCostStore } from "./skillTrainCostStore.js";

function mem(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear() {
      m.clear();
    },
    getItem(k) {
      return m.has(k) ? m.get(k)! : null;
    },
    key() {
      return null;
    },
    removeItem(k) {
      m.delete(k);
    },
    setItem(k, v) {
      m.set(k, String(v));
    },
  };
}

test("SkillTrainCostStore persists per character in localStorage", () => {
  const storage = mem();
  let character = "Wybie";
  const store = new SkillTrainCostStore({ getCharacter: () => character, storage });
  store.mergeTrainRows([
    {
      name: "Sneak",
      currentExp: 100,
      cost1: 4160,
      cost5: 20800,
      cost10: 54080,
      raw: "",
    },
  ]);

  const store2 = new SkillTrainCostStore({ getCharacter: () => "Wybie", storage });
  assert.equal(store2.get("sneak")?.cost1, 4160);

  character = "Other";
  store.onCharacterMaybeChanged();
  assert.equal(store.get("Sneak"), undefined);
  store.updateFromMudText("Sneak                 10267            4160           20800           54080\n");
  assert.equal(store.get("Sneak")?.cost1, 4160);
});

test("enrichMudDisplay updates costs", () => {
  const storage = mem();
  const store = new SkillTrainCostStore({ getCharacter: () => "Elira", storage });
  const costLine = "Bless                    0            1375            6875           13750\n";
  enrichMudDisplay(costLine, store);
  assert.equal(store.get("Bless")?.cost1, 1375);
});
