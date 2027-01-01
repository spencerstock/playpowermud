import assert from "node:assert/strict";
import test from "node:test";
import { enemyConditionRank, enemyConditionTone, normalizeEnemyCondition } from "./enemyCondition.js";

test("normalizeEnemyCondition collapses whitespace", () => {
  assert.equal(normalizeEnemyCondition("  Extremely   Poor "), "extremely poor");
  assert.equal(normalizeEnemyCondition(""), null);
});

test("enemyConditionTone bands by rank", () => {
  assert.equal(enemyConditionTone("almost nonexistent"), "great");
  assert.equal(enemyConditionTone("ok"), "good");
  assert.equal(enemyConditionTone("good"), "mid");
  assert.equal(enemyConditionTone("extremely good"), "bad");
  assert.equal(enemyConditionTone("perfect"), "critical");
  assert.equal(enemyConditionTone("weird foe"), "unknown");
  assert.equal(enemyConditionRank("fair"), 5);
});
