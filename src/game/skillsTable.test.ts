import assert from "node:assert/strict";
import { test } from "node:test";
import { SkillTrainCostStore } from "./skillTrainCostStore.js";
import {
  enrichSkillsTables,
  formatSkillsTableAscii,
  parseSkillsRow,
  splitSkillsLogParts,
} from "./skillsTable.js";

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

function storeFor(character: string): SkillTrainCostStore {
  return new SkillTrainCostStore({ getCharacter: () => character, storage: mem() });
}

const SKILLS_SAMPLE = `Skill                Proficiency                              Experience
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
Backstab             Fair                                          16106
Hide                 Ok                                             1999
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;

test("parseSkillsRow reads skills -p lines", () => {
  const row = parseSkillsRow("Backstab             Fair                                          16106");
  assert.deepEqual(row, {
    name: "Backstab",
    prof: "Fair",
    exp: 16106,
    expMax: false,
    raw: "Backstab             Fair                                          16106",
  });
});

test("parseSkillsRow accepts MAX experience", () => {
  const row = parseSkillsRow("Conjuration          Extremely good                                  MAX");
  assert.deepEqual(row, {
    name: "Conjuration",
    prof: "Extremely good",
    exp: 0,
    expMax: true,
    raw: "Conjuration          Extremely good                                  MAX",
  });
});

const SKILLS_WITH_MAX = `Skill                Proficiency                              Experience
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
Abjuration           Extremely good                                10941
Conjuration          Extremely good                                  MAX
Necromancy           Extremely poor                                  353
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;

test("splitSkillsLogParts keeps rows with MAX experience", () => {
  const parts = splitSkillsLogParts(SKILLS_WITH_MAX);
  assert.equal(parts.length, 1);
  const table = parts[0]!;
  assert.equal(table.type, "table");
  if (table.type !== "table") return;
  assert.equal(table.rows.length, 3);
  assert.equal(table.rows[1]!.name, "Conjuration");
  assert.equal(table.rows[1]!.expMax, true);
});

const SKILLS_ORPHAN_PAGE = `=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
Advanced melee       Very good                                     20554
Sneak                Perfect                                         MAX
Unarmed aversion     Almost nonexistent                              672
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;

test("splitSkillsLogParts detects paginated tail without header", () => {
  const parts = splitSkillsLogParts(SKILLS_ORPHAN_PAGE);
  assert.ok(parts.some((p) => p.type === "table"));
  assert.equal(parts[0]!.type, "table");
  if (parts[0]!.type !== "table") return;
  assert.equal(parts[0]!.rows.length, 3);
  assert.equal(parts[0]!.rows[1]!.name, "Sneak");
  assert.equal(parts[0]!.rows[1]!.expMax, true);
});

test("formatSkillsTableAscii shows progress from cached trainer cost", () => {
  const store = storeFor("Testhero");
  store.mergeTrainRows([
    {
      name: "Backstab",
      currentExp: 16106,
      cost1: 8000,
      cost5: 40000,
      cost10: 120000,
      raw: "",
    },
    {
      name: "Hide",
      currentExp: 1999,
      cost1: 2000,
      cost5: 10000,
      cost10: 30000,
      raw: "",
    },
  ]);

  const rows = [
    { name: "Backstab", prof: "Fair", exp: 16106, raw: "" },
    { name: "Hide", prof: "Ok", exp: 1999, raw: "" },
  ];
  const ascii = formatSkillsTableAscii(rows, store);
  assert.match(ascii, /Backstab.*100%/);
  assert.match(ascii, /Hide.*\[##########\]/);
  assert.match(ascii, /\|\s+8000\s+\|/);
});

test("enrichSkillsTables leaves raw output without cached costs", () => {
  const store = storeFor("Nobody");
  assert.equal(enrichSkillsTables(SKILLS_SAMPLE, store).trimEnd(), SKILLS_SAMPLE.trimEnd());
});

test("formatSkillsTableAscii shows dashes for MAX skills", () => {
  const store = storeFor("Hero");
  store.mergeTrainRows([
    {
      name: "Sneak",
      currentExp: 0,
      cost1: 66560,
      cost5: 332800,
      cost10: 665600,
      raw: "",
    },
    {
      name: "Backstab",
      currentExp: 16106,
      cost1: 8000,
      cost5: 40000,
      cost10: 120000,
      raw: "",
    },
  ]);
  const rows = [
    { name: "Sneak", prof: "Perfect", exp: 0, expMax: true, raw: "" },
    { name: "Backstab", prof: "Fair", exp: 16106, raw: "" },
  ];
  const ascii = formatSkillsTableAscii(rows, store);
  assert.match(ascii, /\| Sneak\s+\| Perfect\s+\|\s+—\s+\| —\s+\|\s+—\s+\| —\s+\|/);
  assert.match(ascii, /Backstab.*100%/);
});

test("formatSkillsTableAscii does not truncate large experience values", () => {
  const store = storeFor("Hero");
  store.mergeTrainRows([
    {
      name: "Pierce",
      currentExp: 262498,
      cost1: 358400,
      cost5: 1792000,
      cost10: 0,
      cost10Text: "Skill Maximum",
      raw: "",
    },
  ]);
  const ascii = formatSkillsTableAscii(
    [{ name: "Pierce", prof: "Excellent", exp: 262498, raw: "" }],
    store,
  );
  assert.match(ascii, /\|\s+262498\s+\|/);
  assert.doesNotMatch(ascii, /\|\s+62498\s+\|/);
  assert.match(ascii, /358400/);
});

test("enrichSkillsTables reskins when costs are known", () => {
  const store = storeFor("Hero");
  store.mergeTrainRows([
    {
      name: "Hide",
      currentExp: 1999,
      cost1: 2000,
      cost5: 10000,
      cost10: 30000,
      raw: "",
    },
  ]);
  const out = enrichSkillsTables(SKILLS_SAMPLE, store);
  assert.match(out, /Skills/);
  assert.match(out, /\| Hide /);
  assert.doesNotMatch(out, /Proficiency\s+Experience/);
});
