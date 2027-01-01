import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_COMMS_FILTERS,
  entryMatchesCommsFilters,
  lastTellSender,
  replyTargetForEntry,
} from "./commsFilters.js";
import type { CommsEntry } from "../game/commsLogIngest.js";

test("entryMatchesCommsFilters splits guild vs group channels", () => {
  const guild: CommsEntry = {
    at: 1,
    kind: "channel",
    speaker: "Bob",
    channel: "Assassin",
    message: "hi",
  };
  const group: CommsEntry = {
    at: 2,
    kind: "channel",
    speaker: "Bob",
    channel: "group",
    message: "hi",
  };
  assert.equal(entryMatchesCommsFilters(guild, { ...DEFAULT_COMMS_FILTERS, guild: false }), false);
  assert.equal(entryMatchesCommsFilters(group, { ...DEFAULT_COMMS_FILTERS, guild: false, group: true }), true);
  assert.equal(entryMatchesCommsFilters(group, { ...DEFAULT_COMMS_FILTERS, group: false }), false);
});

test("lastTellSender and replyTargetForEntry prefer the other party", () => {
  const entries: CommsEntry[] = [
    { at: 1, kind: "say", speaker: "You", message: "hi" },
    { at: 2, kind: "tell", speaker: "Weaver", message: "yo" },
    { at: 3, kind: "tell", speaker: "You", target: "Weaver", message: "hey" },
  ];
  assert.equal(lastTellSender(entries), "Weaver");
  assert.equal(replyTargetForEntry(entries[2]!), "Weaver");
  assert.equal(replyTargetForEntry(entries[1]!), "Weaver");
});
