import assert from "node:assert/strict";
import { test } from "node:test";
import {
  asciiRankProgressBar,
  asciiSkillProgressBar,
  enrichSkillTrainTables,
  formatSkillTrainTableAscii,
  parseSkillTrainRow,
  skillTrainProgress,
  skillTrainRowHasProgress,
  splitSkillTrainLogParts,
} from "./skillTrainTable.js";

const SAMPLE = `Name of skill     Current Exp.   Cost to Train   Cost to Train   Cost to Train 
                     Points         1 Point         5 Points       10 points   
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
Advanced melee        294             660             4620           11220
Dodging               791             800             4800           12800
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;

test("parseSkillTrainRow reads Loreman table lines", () => {
  const row = parseSkillTrainRow("Advanced melee        294             660             4620           11220");
  assert.deepEqual(row, {
    name: "Advanced melee",
    currentExp: 294,
    cost1: 660,
    cost5: 4620,
    cost10: 11220,
    raw: "Advanced melee        294             660             4620           11220",
  });
});

test("skillTrainProgress pct and points to rank", () => {
  assert.deepEqual(skillTrainProgress({ currentExp: 294, cost1: 660, cost10: 11220 }), {
    pctToNextPoint: 45,
    pointsToRank: 3,
  });
});

test("asciiSkillProgressBar uses # and . only", () => {
  assert.equal(asciiSkillProgressBar(0), "[..........]");
  assert.equal(asciiSkillProgressBar(100), "[##########]");
  assert.match(asciiSkillProgressBar(45), /^\[#+\.+\]$/);
});

test("asciiRankProgressBar dots are points until cost doubles", () => {
  assert.equal(asciiRankProgressBar(3), "[#######...]");
  assert.equal(asciiRankProgressBar(0), "[##########]");
  assert.equal(asciiRankProgressBar(10), "[..........]");
});

test("formatSkillTrainTableAscii is box-drawn ASCII", () => {
  const rows = splitSkillTrainLogParts(SAMPLE);
  assert.equal(rows[0]!.type, "table");
  const ascii = formatSkillTrainTableAscii((rows[0] as { rows: Parameters<typeof formatSkillTrainTableAscii>[0] }).rows);
  assert.match(ascii, /^\+[-+]+\+/m);
  assert.doesNotMatch(ascii, /[^\x20-\x7E\n]/);
  assert.match(ascii, /Advanced melee.*\[#####\.\.\.\.\.\].*45%/);
  assert.match(ascii, /Advanced melee.*\[#######\.\.\.\]/);
});

test("enrichSkillTrainTables replaces mud table with ASCII block", () => {
  const out = enrichSkillTrainTables(`Before.\n${SAMPLE}\nAfter.`);
  assert.match(out, /Before\./);
  assert.match(out, /After\./);
  assert.match(out, /Skill training/);
  assert.doesNotMatch(out, /Cost to Train   Cost to Train/);
});

test("parseSkillTrainRow accepts MAX and zero train costs near skill cap", () => {
  const max = parseSkillTrainRow("Backstab             MAX             1320            6600           18480");
  assert.deepEqual(max, {
    name: "Backstab",
    currentExp: 0,
    cost1: 1320,
    cost5: 6600,
    cost10: 18480,
    currentExpText: "MAX",
    raw: "Backstab             MAX             1320            6600           18480",
  });
  const capped = parseSkillTrainRow("Hide                 54000           ---             ---            ---");
  assert.equal(capped?.name, "Hide");
  assert.equal(capped?.currentExp, 54000);
  assert.equal(capped?.cost1Text, "---");
  const noTrain = parseSkillTrainRow("Sneak                10267               0               0               0");
  assert.equal(noTrain?.cost1, 0);
  assert.ok(noTrain && !skillTrainRowHasProgress(noTrain));
});

test("parseSkillTrainRow skips --- progress column before train costs", () => {
  const pierce = parseSkillTrainRow(
    "Pierce               262498           ---             358400           1792000           Skill Maximum",
  );
  assert.equal(pierce?.currentExp, 262498);
  assert.equal(pierce?.cost1, 358400);
  assert.equal(pierce?.cost5, 1792000);
  assert.equal(pierce?.cost10Text, "Skill Maximum");
});

test("parseSkillTrainRow accepts multi-word Skill Maximum / Guild Maximum cells", () => {
  const backstab = parseSkillTrainRow(
    "Backstab             328702      Skill Maximum   Skill Maximum   Skill Maximum",
  );
  assert.equal(backstab?.name, "Backstab");
  assert.equal(backstab?.currentExp, 328702);
  assert.equal(backstab?.cost1Text, "Skill Maximum");
  const hide = parseSkillTrainRow("Hide                 27691           51200       Skill Maximum   Skill Maximum ");
  assert.equal(hide?.cost5Text, "Skill Maximum");
  const climb = parseSkillTrainRow("Climb                 2977       Guild Maximum   Guild Maximum   Guild Maximum ");
  assert.equal(climb?.cost1Text, "Guild Maximum");
});

test("enrichSkillTrainTables keeps maxed or non-numeric cost rows in the block", () => {
  const raw = `${SAMPLE.split("Dodging")[0]}Backstab             MAX             1320            6600           18480
Hide                 54000           ---             ---            ---
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const out = enrichSkillTrainTables(raw);
  assert.match(out, /\| Backstab /);
  assert.match(out, /MAX/);
  assert.match(out, /\| Hide /);
  assert.match(out, /---/);
});

test("splitSkillTrainLogParts leaves unrelated text alone", () => {
  const plain = "You have 500 experience points.\n";
  assert.deepEqual(splitSkillTrainLogParts(plain), [{ type: "text", text: plain }]);
});

test("splitSkillTrainLogParts skips interrupt lines before trailing skills", () => {
  const raw = `${SAMPLE.split("Dodging")[0]}Slash                   798           12800           89600          217600
Loreman says in drow : (continued)
Sneak                 10267            4160           20800           54080
Unarmed                   0              400             2000            6000
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const parts = splitSkillTrainLogParts(raw);
  const table = parts.find((p) => p.type === "table") as { rows: { name: string }[] };
  assert.ok(table);
  assert.deepEqual(
    table.rows.map((r) => r.name),
    ["Advanced melee", "Slash", "Sneak", "Unarmed"],
  );
});

test("enrichSkillTrainTables one flush merges header block and paginated tail", () => {
  const page1 = `${SAMPLE.split("Dodging")[0]}Slash                   798           12800           89600          217600
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const page2 = `Sneak                 10267            4160           20800           54080
Unarmed                   0              400             2000            6000
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const out = enrichSkillTrainTables(`${page1}\n${page2}`);
  const sneakRows = out.match(/\| Sneak /g);
  assert.equal(sneakRows?.length, 1);
  assert.doesNotMatch(out, /\nSneak\s+10267/);
});

test("enrichSkillTrainTables merges paginated tail without header", () => {
  const page1 = `${SAMPLE.split("Dodging")[0]}Slash                   798           12800           89600          217600
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const page2 = `Sneak                 10267            4160           20800           54080
Unarmed                   0              400             2000            6000
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const out = enrichSkillTrainTables(page1) + enrichSkillTrainTables(page2);
  assert.match(out, /\| Sneak /);
  assert.match(out, /\| Unarmed /);
  assert.doesNotMatch(out, /\nSneak\s+10267/);
});

test("enrichSkillTrainTables splits separator glued to skill row", () => {
  const raw = `Name of skill     Current Exp.   Cost to Train   Cost to Train   Cost to Train 
                     Points         1 Point         5 Points       10 points   
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
Advanced melee        294             660             4620           11220
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=Sneak                 10267            4160           20800           54080
Unarmed                   0              400             2000            6000
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const out = enrichSkillTrainTables(raw);
  assert.match(out, /\| Sneak /);
  assert.match(out, /\| Unarmed /);
});

test("enrichSkillTrainTables includes all Loreman skills in one block", () => {
  const raw = `Name of skill     Current Exp.   Cost to Train   Cost to Train   Cost to Train 
                     Points         1 Point         5 Points       10 points   
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
Advanced melee        229             1320            9240           22440
Slash                   798           12800           89600          217600
Sneak                 10267            4160           20800           54080
Unarmed                   0              400             2000            6000
=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=`;
  const out = enrichSkillTrainTables(raw);
  assert.match(out, /\| Sneak /);
  assert.match(out, /\| Unarmed /);
});
