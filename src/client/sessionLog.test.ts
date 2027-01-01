import assert from "node:assert/strict";
import { test } from "node:test";
import { redactPasswords } from "./sessionLog.js";

test("redactPasswords masks password prompts and inline secrets", () => {
  assert.match(redactPasswords("Password: hunter2"), /Password: \*{8}/);
  assert.match(redactPasswords("Enter password: secret"), /\*{8}/);
  assert.equal(redactPasswords("You say : hello"), "You say : hello");
});
