import assert from "node:assert/strict";
import test from "node:test";
import {
  extractRoomEntityWords,
  pushRecentWords,
  tabCompleteWord,
} from "./tabComplete.js";

test("pushRecentWords dedupes case-insensitively", () => {
  const words: string[] = [];
  pushRecentWords(words, "look goblin");
  pushRecentWords(words, "kill Goblin");
  assert.deepEqual(words, ["look", "kill", "Goblin"]);
});

test("extractRoomEntityWords finds standing NPCs", () => {
  const words = extractRoomEntityWords("A goblin is standing here.\nBob is here.");
  assert.ok(words.some((w) => /goblin/i.test(w)));
  assert.ok(words.some((w) => /Bob/i.test(w)));
});

test("tabCompleteWord cycles matches", () => {
  const sources = { recentWords: ["north", "necklace"], roomWords: ["Necromancer"] };
  const a = tabCompleteWord("look ne", 7, sources, 0);
  assert.ok(a);
  assert.match(a!.text, /^look Ne/i);
  const b = tabCompleteWord("look ne", 7, sources, 1);
  assert.ok(b);
  assert.notEqual(a!.text, b!.text);
});
