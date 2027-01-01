import assert from "node:assert/strict";
import { test } from "node:test";
import { groupMemberHpPct, parseGroupHealthTable } from "./groupHealth.js";

const SAMPLE = `
|   Group Member   |    HP     |     SP    |
|------------------|-----------|-----------|
| Elira            |  100/100  |  366/491  |
| Wybie            |  559/1120 |  124/50   |
`;

test("parseGroupHealthTable reads ghealth rows", () => {
  const map = parseGroupHealthTable(SAMPLE);
  assert.equal(map.size, 2);
  assert.deepEqual(map.get("elira"), { hp: 100, hpMax: 100, sp: 366, spMax: 491 });
  assert.deepEqual(map.get("wybie"), { hp: 559, hpMax: 1120, sp: 124, spMax: 50 });
});

test("groupMemberHpPct", () => {
  assert.equal(groupMemberHpPct(SAMPLE, "Wybie"), (559 / 1120) * 100);
  assert.equal(groupMemberHpPct(SAMPLE, "nobody"), null);
});
