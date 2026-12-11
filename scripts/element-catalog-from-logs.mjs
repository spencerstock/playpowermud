#!/usr/bin/env node
/**
 * Scan mudwithme session logs for elemental / magical attack lines from
 * guidebook NPCs (same roster as public/wiki/guidebook/index.html).
 *
 * Usage:
 *   node scripts/element-catalog-from-logs.mjs              # JSON report
 *   node scripts/element-catalog-from-logs.mjs --dragon-rows  # guidebook table rows
 *   SKIP_ARCHIVE=1 …   # omit ~/.mudwithme-vpn/state/mudwithme.log (faster; daily files only)
 */
import fs from "fs";
import path from "path";
import readline from "readline";
import os from "os";

const LOG_DIRS = ["/tmp", path.join(os.homedir(), ".mudwithme-vpn/state")];

/** DKR guide order + extra colors seen in drops / logs */
const DRAGON_NAMES = [
  "White dragon",
  "Brown dragon",
  "Yellow dragon",
  "Lead dragon",
  "Copper dragon",
  "Brass dragon",
  "Black dragon",
  "Green dragon",
  "Orange dragon",
  "Blue dragon",
  "Silver dragon",
  "Crystal dragon",
  "Aqua dragon",
  "Vampire dragon",
  "Red dragon",
  "Mottled dragon",
  "Gold dragon",
  "Purple dragon",
  "Shadow dragon",
  "Wyrmfather",
  "Pink dragon",
  "Shimmer dragon",
  "Vampiric dragon",
];

const NON_DRAGON_GUIDEBOOK_NPCS = [
  "Beholder",
  "Cloaker",
  "Purolgar",
  "Rizzen",
  "Drow priestess",
  "Lich",
];

const GUIDEBOOK_NPCS = [...DRAGON_NAMES, ...NON_DRAGON_GUIDEBOOK_NPCS];

const DRAGON_COLOR_WORDS = DRAGON_NAMES.filter((n) => n.endsWith(" dragon")).map((n) =>
  n.replace(/ dragon$/i, "").toLowerCase(),
);

/** Lowercase alias → canonical guidebook name */
const NPC_ALIASES = new Map(
  GUIDEBOOK_NPCS.flatMap((name) => {
    const base = name.toLowerCase();
    const out = [[base, name]];
    if (base.includes(" dragon")) {
      const short = base.replace(" dragon", "");
      out.push([`${short} dragon`, name]);
      out.push([`the ${base}`, name]);
    }
    return out;
  }),
);

const byDate = new Map();
for (const dir of LOG_DIRS) {
  try {
    for (const f of fs.readdirSync(dir)) {
      const m = f.match(/^mudwithme-(\d{4}-\d{2}-\d{2})\.log$/);
      if (m) {
        const full = path.join(dir, f);
        if (!byDate.has(m[1]) || dir === "/tmp") byDate.set(m[1], full);
      }
    }
  } catch {
    /* missing dir */
  }
}
const dailyPaths = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([, p]) => p);
const archivePath = path.join(os.homedir(), ".mudwithme-vpn/state/mudwithme.log");
const paths = [...dailyPaths];
if (!process.env.SKIP_ARCHIVE && fs.existsSync(archivePath)) paths.push(archivePath);

const ansi = /\x1b\[[0-9;]*[a-zA-Z]/g;
const strip = (s) => s.replace(ansi, "").trim();

const isMeta = (L) =>
  !L ||
  L.startsWith("[HP:") ||
  L.startsWith(">>>") ||
  L.startsWith("[mudwithme]") ||
  L.startsWith("[Group]") ||
  L.startsWith("[Dec ");

/** Combat log lines that are not attacks (still parse NPC for context). */
const isNoiseLine = (L) =>
  /protection from magical energy deflects/i.test(L) ||
  /\blooks at you with\b/i.test(L) ||
  /\bdragonoid looks\b/i.test(L);

const ELEMENT_RULES = [
  { id: "ice", re: /\b(ice|frozen|freezing|freezes|cold air|cold at|FREEZING)\b/i },
  { id: "fire", re: /\b(fire|flames?|ball of fire|magical flames|gouts of flame)\b/i },
  { id: "acid", re: /\b(acid|noxious stream)\b/i },
  { id: "poison", re: /\b(poison|diseased air|rot and decay|vile air)\b/i },
  {
    id: "illusion",
    re: /\b(illusion|false images|oddness|very odd|very strange|cannot stop|laugh|dizzying|nightmare|disbelief|faerie|feel quite stupid|feel clumsy)\b/i,
  },
  { id: "energy", re: /\b(energy|lightning|electrical|ribbon|orb of light|plasma|energy ray|ray hits|\bFORCE\b)\b/i },
];

/** Map a line to a guidebook NPC if the line attributes the attack to them. */
function npcFromLine(L) {
  const lower = L.toLowerCase();
  if (isMeta(L)) return null;
  if (/^a (blue|green|white|cyan) ray shoots from lich\b/i.test(L)) return "Lich";
  if (/^you go blind after a white ray from lich\b/i.test(L)) return "Lich";
  if (/^a cyan ray slams into you/i.test(L)) {
    for (let j = 0; j < 1; j++) {
      /* attribution requires nearby context; skip orphan rays */
    }
  }
  for (const [alias, canon] of NPC_ALIASES) {
    if (alias.startsWith("the ")) {
      if (lower.includes(alias)) return canon;
      continue;
    }
    const re = new RegExp(`^(?:the )?${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re.test(L)) return canon;
    const re2 = new RegExp(`\\bfrom ${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re2.test(L)) return canon;
    const re3 = new RegExp(`sent from ${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
    if (re3.test(L)) return canon;
    const re4 = new RegExp(`after ${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re4.test(L)) return canon;
    const re5 = new RegExp(`^after (?:the )?${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re5.test(L)) return canon;
  }
  if (/^wyrmfather\b/i.test(L)) return "Wyrmfather";
  const theDragon = L.match(/^the ([a-z]+) dragon\b/i);
  if (theDragon) {
    const key = `${theDragon[1].toLowerCase()} dragon`;
    return NPC_ALIASES.get(key) ?? null;
  }
  const bareDragon = L.match(/^([a-z]+) dragon\b/i);
  if (bareDragon && DRAGON_COLOR_WORDS.includes(bareDragon[1].toLowerCase())) {
    const key = `${bareDragon[1].toLowerCase()} dragon`;
    return NPC_ALIASES.get(key) ?? null;
  }
  return null;
}

function elementsFromLine(L) {
  const out = new Set();
  for (const { id, re } of ELEMENT_RULES) {
    if (re.test(L)) out.add(id);
  }
  if (/\bray\b/i.test(L) && !out.has("energy")) {
    if (/\b(cyan|white|green|blue) ray\b/i.test(L)) out.add("energy");
  }
  if (/\bensnaring you\b/i.test(L) || /\blarge web\b/i.test(L)) out.add("entangle");
  return [...out];
}

/** @type {Map<string, { lines: Map<string, number>, elements: Map<string, number> }>} */
const byNpc = new Map();
for (const n of GUIDEBOOK_NPCS) {
  byNpc.set(n, { lines: new Map(), elements: new Map() });
}

let orphanRays = [];

async function analyze(filePaths) {
  for (const file of filePaths) {
    const lines = [];
    const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
    for await (const raw of rl) lines.push(strip(raw));

    for (let i = 0; i < lines.length; i++) {
      const L = lines[i];
      if (isMeta(L)) continue;
      if (isNoiseLine(L)) continue;
      if (/^\s*Rizzen is already resistant\b/i.test(L)) continue;
      if (/^You (attempt to )?cast\b/i.test(L) && /\bRizzen\b/i.test(L)) continue;

      let npc = npcFromLine(L);
      if (!npc && /^a (blue|green|white|cyan) ray/i.test(L)) {
        for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
          const prev = npcFromLine(lines[j]);
          if (prev) {
            npc = prev;
            break;
          }
        }
      }
      if (!npc) continue;

      const els = elementsFromLine(L);
      if (!els.length && !/\b(you|everyone|wybie|fiz|arnie)\b/i.test(L)) continue;
      const attackish =
        els.length > 0 ||
        /\b(breathes|breaths|hits you|engulfs|slams|ensnaring|blind|casts a spell|hurls|sends deadly)\b/i.test(L);
      if (!attackish) continue;

      const bucket = byNpc.get(npc);
      if (!bucket) continue;
      const norm = L.length > 140 ? `${L.slice(0, 137)}…` : L;
      bucket.lines.set(norm, (bucket.lines.get(norm) || 0) + 1);
      for (const e of els) {
        bucket.elements.set(e, (bucket.elements.get(e) || 0) + 1);
      }
    }
  }
}

await analyze(paths);

const report = {};
for (const [npc, { lines, elements }] of byNpc) {
  const topLines = [...lines.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (!topLines.length) continue;
  report[npc] = {
    elements: Object.fromEntries([...elements.entries()].sort((a, b) => b[1] - a[1])),
    sampleLines: topLines.map(([text, count]) => ({ text, count })),
  };
}

const ELEMENT_COLS = ["ice", "fire", "acid", "poison", "illusion", "energy"];

function displayNpcName(canon) {
  if (canon === "Wyrmfather") return "Wyrmfather";
  return canon.replace(/\bdragon\b/, "Dragon");
}

function dragonGuidebookRows() {
  const esc = (s) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const lines = [];
  for (const npc of DRAGON_NAMES) {
    const data = report[npc];
    const label = displayNpcName(npc);
    if (!data) {
      lines.push(
        `          <tr>\n            <th scope="row">${label}</th>\n            <td colspan="7">No elemental attack line naming ${label} in this window.</td>\n          </tr>`,
      );
      continue;
    }
    const cells = ELEMENT_COLS.map((id) => (data.elements[id] ? "<td>✓</td>" : "<td></td>")).join("\n            ");
    const examples = data.sampleLines
      .filter(({ text }) => !isNoiseLine(text))
      .slice(0, 8)
      .map(({ text }) => `<code>${esc(text)}</code>`)
      .join(";\n              ");
    lines.push(
      `          <tr>\n            <th scope="row">${label}</th>\n            ${cells}\n            <td>\n              ${examples}\n            </td>\n          </tr>`,
    );
  }
  return lines.join("\n");
}

const payload = {
  logFiles: paths.length,
  dates: [...byDate.keys()].sort(),
  npcsWithElementLines: Object.keys(report).sort(),
  byNpc: report,
};

if (process.argv.includes("--dragon-rows")) {
  console.log(dragonGuidebookRows());
} else {
  console.log(JSON.stringify(payload, null, 2));
}