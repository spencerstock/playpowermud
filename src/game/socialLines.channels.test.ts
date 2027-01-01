import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isDevChannelName,
  isGroupChannelName,
  parsePowermudChatLine,
} from "./socialLines.js";

test("parsePowermudChatLine captures guild and group channels", () => {
  assert.deepEqual(parsePowermudChatLine("[Melee-Magthere] Cougar : ready?"), {
    kind: "channel",
    speaker: "Cougar",
    channel: "Melee-Magthere",
    message: "ready?",
    raw: "[Melee-Magthere] Cougar : ready?",
  });
  assert.equal(parsePowermudChatLine("[group] Bob : heal please")?.channel, "group");
  assert.equal(isGroupChannelName("group"), true);
  assert.equal(isGroupChannelName("Group"), true);
  assert.equal(isGroupChannelName("groupchat"), true);
  assert.equal(isGroupChannelName("Melee-Magthere"), false);
});

test("dev channel names are recognized for default exclusion", () => {
  assert.equal(isDevChannelName("dev"), true);
  assert.equal(isDevChannelName("Dev"), true);
  assert.equal(isDevChannelName("developers"), true);
  assert.equal(isDevChannelName("imm"), true);
  assert.equal(isDevChannelName("Adventurer"), false);
});

test("parsePowermudChatLine captures player emotes", () => {
  const e = parsePowermudChatLine("Lorax pokes you in the ribs.", "Wybie");
  assert.equal(e?.kind, "emote");
  assert.equal(e?.speaker, "Lorax");
  assert.equal(e?.verb, "pokes");
  assert.equal(e?.target, "you");
  assert.equal(parsePowermudChatLine("Duergar punches you with zeal, but doing no damage."), null);
});
