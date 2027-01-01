import assert from "node:assert/strict";
import test from "node:test";
import {
  activeSkillCooldowns,
  cooldownSecondsLeft,
  noteSkillCooldowns,
  skillCooldownsInText,
} from "./skillCooldowns.js";

test("skillCooldownsInText matches globe cast and resist", () => {
  assert.equal(
    skillCooldownsInText("Brenoak somehow resists the Globe of Darkness!").length,
    1,
  );
  assert.equal(
    skillCooldownsInText(
      "After concentrating a moment, you will a Globe of Darkness over your target!",
    ).length,
    1,
  );
  assert.equal(
    skillCooldownsInText("You feel you must wait before trying that skill again.").length,
    0,
  );
});

test("cooldownSecondsLeft rounds up", () => {
  const now = 1_000_000;
  assert.equal(cooldownSecondsLeft(now + 36_000, now), 36);
  assert.equal(cooldownSecondsLeft(now + 1, now), 1);
  assert.equal(cooldownSecondsLeft(now - 1, now), 0);
});

test("noteSkillCooldowns arms and expires", () => {
  const map = new Map();
  const now = 5_000;
  noteSkillCooldowns("you will a Globe of Darkness!", map, now);
  assert.equal(activeSkillCooldowns(map, now).length, 1);
  assert.equal(activeSkillCooldowns(map, now + 36_000).length, 0);
});
