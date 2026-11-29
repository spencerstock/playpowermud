/**
 * Parse raw in-game guild help into wiki-friendly structures.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW_PATH = path.join(__dirname, "..", "data", "guild-help-raw.json");
const PARSED_PATH = path.join(__dirname, "..", "data", "guild-help-parsed.json");

const SCHOOL_LABEL = {
  Abjur: "Abjuration",
  Alt: "Alteration",
  Conjur: "Conjuration",
  Div: "Divination",
  Enchant: "Enchantment",
  Enc: "Enchantment",
  Evoc: "Evocation",
  Illus: "Illusion",
  Necro: "Necromancy",
};

/** @param {string | null | undefined} text */
export function parseMainHelp(text) {
  if (!text) return null;
  /** @type {Record<string, string>} */
  const fields = {};
  const fieldRe =
    /^(Guild|Races Allowed|Ability Req's|Guild Skills|Guild Schools|Location|Locations|Guild Bonuses|Description)\s*:\s*/gm;
  let m;
  const starts = [];
  while ((m = fieldRe.exec(text)) !== null) {
    starts.push({ key: m[1].replace("'", ""), index: m.index, valueStart: m.index + m[0].length });
  }
  for (let i = 0; i < starts.length; i++) {
    const end = starts[i + 1]?.index ?? text.length;
    const raw = text.slice(starts[i].valueStart, end).replace(/\s+/g, " ").trim();
    fields[starts[i].key] = raw;
  }
  if (!fields.Guild) return null;
  return {
    guild: fields.Guild,
    races: fields["Races Allowed"] ?? "",
    stats: fields["Ability Req's"] ?? fields["Ability Reqs"] ?? "",
    skills: fields["Guild Skills"] ?? "",
    schools: fields["Guild Schools"] ?? "",
    where: fields.Locations ?? fields.Location ?? "",
    bonuses: fields["Guild Bonuses"] ?? "",
    description: fields.Description ?? "",
  };
}

/** @param {string | null | undefined} text */
export function parseSpellsHelp(text) {
  if (!text || /no help file/i.test(text)) return [];
  /** @type {{ school: string; level: number; name: string }[]} */
  const spells = [];
  for (const line of text.split("\n")) {
    const m = line.match(/^(\S+)\s+(\d+)\s+(.+)$/);
    if (!m) continue;
    const school = SCHOOL_LABEL[m[1]] ?? m[1];
    spells.push({ school, level: Number(m[2]), name: m[3].trim() });
  }
  spells.sort((a, b) => a.level - b.level || a.school.localeCompare(b.school) || a.name.localeCompare(b.name));
  return spells;
}

/** @param {string | null | undefined} text */
export function parseCmdsHelp(text) {
  if (!text || /no help file/i.test(text)) return [];
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => !/^Guildhelp$/i.test(l) && !/^Guildinfo$/i.test(l));
}

/** @param {string | null | undefined} text */
export function parseArmorTable(text) {
  if (!text) return [];
  const idx = text.indexOf("Armor Allowed");
  if (idx < 0) return [];
  const chunk = text.slice(idx);
  /** @type {{ slot: string; allowed: string }[]} */
  const rows = [];
  for (const line of chunk.split("\n")) {
    const m = line.match(/^\s{0,20}(\w[\w ]*?)\s{2,}(.+)$/);
    if (!m) continue;
    const slot = m[1].trim();
    if (/^Type$|^Allowed$|^=+/.test(slot)) continue;
    if (slot.length < 2) continue;
    rows.push({ slot, allowed: m[2].trim() });
    if (rows.length >= 20) break;
  }
  return rows;
}

/** @param {string | null | undefined} text */
export function parseOfficerBlocks(text) {
  if (!text) return [];
  /** @type {{ title: string; lines: string[] }[]} */
  const blocks = [];
  const lines = text.split("\n");
  /** @type {{ title: string; lines: string[] } | null} */
  let current = null;
  for (const line of lines) {
    if (/^(Office|Position|Circle|Title)\s*:/.test(line.trim())) {
      if (current) blocks.push(current);
      current = { title: line.trim(), lines: [] };
      continue;
    }
    if (/^(Office|Position|Circle)\s{2,}/.test(line)) {
      if (current) blocks.push(current);
      current = { title: line.trim(), lines: [] };
      continue;
    }
    if (/^[-=]{3,}/.test(line.trim()) && current) {
      blocks.push(current);
      current = null;
      continue;
    }
    if (current && line.trim()) current.lines.push(line.trim());
  }
  if (current) blocks.push(current);
  return blocks.filter((b) => b.lines.length > 0).slice(0, 24);
}

/** @param {Record<string, { main: string | null; info: string | null; spells: string | null; cmds: string | null; topic?: string }>} raw */
export function parseAllGuildHelp(raw) {
  /** @type {Record<string, unknown>} */
  const parsed = {};
  for (const [slug, bundle] of Object.entries(raw)) {
    parsed[slug] = {
      topic: bundle.topic,
      main: parseMainHelp(bundle.main),
      infoText: bundle.info ?? null,
      officers: parseOfficerBlocks(bundle.info),
      armor: parseArmorTable(bundle.info ?? bundle.main),
      spells: parseSpellsHelp(bundle.spells),
      cmds: parseCmdsHelp(bundle.cmds),
    };
  }
  return parsed;
}

/** @param {{ school: string; level: number; name: string }[]} spells */
export function renderSpellsTableHtml(spells) {
  if (!spells?.length) return "";
  const rows = spells
    .map(
      (s) =>
        `          <tr><td>${escapeHtml(s.school)}</td><td>${s.level}</td><td><code>${escapeHtml(s.name)}</code></td></tr>`,
    )
    .join("\n");
  return `
      <h3 id="guild-spells">Spell list</h3>
      <table>
        <thead><tr><th>School</th><th>Level</th><th>Spell</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>`;
}

/** @param {string[]} cmds */
export function renderCmdsTableHtml(cmds) {
  const filtered = guildSpecificCommands(cmds);
  if (!filtered.length) return "";
  const rows = filtered
    .map((c) => `          <tr><td><code>${escapeHtml(c)}</code></td></tr>`)
    .join("\n");
  return `
      <h3 id="guild-commands">Guild-specific commands</h3>
      <table>
        <thead><tr><th>Command</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>`;
}

/** @param {{ slot: string; allowed: string }[]} armor */
export function renderArmorTableHtml(armor) {
  if (!armorHasRestrictions(armor)) return "";
  const rows = armor
    .map((r) => `          <tr><td>${escapeHtml(r.slot)}</td><td>${escapeHtml(r.allowed)}</td></tr>`)
    .join("\n");
  return `
      <h3 id="guild-armor">Armor allowed</h3>
      <table>
        <thead><tr><th>Slot</th><th>Allowed</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>`;
}

/** @param {{ title: string; lines: string[] }[]} blocks */
export function structureOfficers(blocks) {
  if (!blocks?.length) return [];
  /** @type {{ office: string; exp: string; count: string; perks: string }[]} */
  const rows = [];
  for (const b of blocks) {
    const fields = {};
    for (const raw of [b.title, ...b.lines]) {
      const m = raw.match(/^([^:]+)\s*:\s*(.+)$/);
      if (!m) continue;
      const key = m[1].trim().toLowerCase().replace(/\s+/g, " ");
      fields[key] = fields[key] ? `${fields[key]} ${m[2].trim()}` : m[2].trim();
    }
    const office =
      fields.office ??
      fields.position ??
      fields.title ??
      b.title.replace(/^(Office|Position|Title|Circle)\s*:\s*/i, "").trim();
    if (!office || /^armor allowed/i.test(office)) continue;
    const exp = fields["req's"] ?? fields["min exp"] ?? fields["exp min"] ?? fields.reqs ?? "";
    const count = fields.number ?? fields.num ?? "";
    const perks = [fields.bonuses, fields.duties, fields["skill max"], fields.spells, fields.summons]
      .filter(Boolean)
      .join("; ");
    if (!exp && !count && !perks) continue;
    rows.push({ office, exp, count, perks });
  }
  return rows;
}

/** @param {ReturnType<typeof structureOfficers>} officers */
/** @param {{ title: string; lines: string[] }[]} blocks */
export function renderOfficersTableHtml(blocks) {
  const structured = structureOfficers(blocks);
  if (!structured.length) return "";
  const rows = structured
    .map(
      (o) =>
        `          <tr><td>${escapeHtml(o.office)}</td><td>${escapeHtml(o.exp)}</td><td>${escapeHtml(o.count)}</td><td>${escapeHtml(o.perks)}</td></tr>`,
    )
    .join("\n");
  return `
      <h3 id="guild-officers">Offices &amp; rank perks</h3>
      <table>
        <thead><tr><th>Office</th><th>Min exp</th><th>Slots</th><th>Bonuses &amp; duties</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>`;
}

const GENERIC_GUILD_COMMANDS = new Set(
  [
    "rest",
    "effects",
    "guildhelp",
    "guildinfo",
    "gauge <opponent>",
    "disarm <opponent>",
    "judge <item1> against <item2>",
    "judge",
    "judge <item> against <item2>",
    "hand-code",
    "listspells",
    "cast <spell> at/on <target>",
    "meditate",
    "hide",
    "unhide",
    "weave",
    "scribe <scroll|list>",
  ].map((c) => c.toLowerCase()),
);

/** @param {string[]} cmds */
export function guildSpecificCommands(cmds) {
  return cmds.filter((c) => {
    const key = c.replace(/\s+/g, " ").trim().toLowerCase();
    if (GENERIC_GUILD_COMMANDS.has(key)) return false;
    if (/^guildhelp|^guildinfo|^effects$/i.test(key)) return false;
    return true;
  });
}

/** @param {{ slot: string; allowed: string }[]} armor */
export function armorHasRestrictions(armor) {
  if (!armor?.length) return false;
  return armor.some((r) => {
    const a = r.allowed.toLowerCase();
    return a !== "yes" || /no |except|only|metal|mithril/i.test(r.allowed);
  });
}

/** @param {string | null | undefined} infoText */
export function parseMechanicsBullets(infoText) {
  if (!infoText) return [];
  /** @type {string[]} */
  const tips = [];
  if (/Benefits:/i.test(infoText)) {
    const chunk = infoText.split(/Benefits:/i)[1]?.split(/Synopsis:|Officer details/i)[0] ?? "";
    for (const line of chunk.split("\n")) {
      const m = line.match(/^\s*\*\s+(.+)/);
      if (m) tips.push(m[1].trim());
      if (/^Disadvantages:/i.test(line)) break;
    }
  }
  if (/Disadvantages:/i.test(infoText)) {
    const chunk = infoText.split(/Disadvantages:/i)[1]?.split(/\n\n\/\/|\n\nOfficer/i)[0] ?? "";
    for (const line of chunk.split("\n")) {
      const m = line.match(/^\s*\*\s+(.+)/);
      if (m) tips.push(`(Limitation) ${m[1].trim()}`);
    }
  }
  const sections = [
    infoText.match(/Advantages\n-+\n([\s\S]*?)(?=\n\nDisadvantages|\n\n\/\/|$)/i),
    infoText.match(/Disadvantages\n-+\n([\s\S]*?)(?=\n\n\/\/|$)/i),
  ];
  for (const sec of sections) {
    if (!sec) continue;
    for (const line of sec[1].split("\n")) {
      const m = line.match(/^\s*\*\s+(.+)/);
      if (m) tips.push(m[1].trim());
    }
  }
  if (infoText.includes("rangerc") || /^\/\/Help on/i.test(infoText)) {
    for (const line of infoText.split("\n")) {
      const m = line.match(/^\s*-\s+(.+)/);
      if (!m) continue;
      if (/^below is/i.test(m[1])) break;
      tips.push(m[1].trim());
    }
  }
  if (/^- Drinking and Eating/i.test(infoText) || infoText.includes("Mental Calmness")) {
    for (const line of infoText.split("\n")) {
      const m = line.match(/^\s*-\s+(.+)/);
      if (!m) continue;
      if (m[1].startsWith("//")) break;
      tips.push(m[1].trim());
    }
  }
  const callouts = [
    /must be a registered PKer/i,
    /must be a PKer/i,
    /preferred <race>/i,
    /THIS CAN BE DONE ONLY ONE TIME/i,
    /cannot use banks/i,
    /more than \d+ coins/i,
  ];
  for (const re of callouts) {
    const line = infoText.split("\n").find((l) => re.test(l));
    if (line) {
      const t = line.trim().replace(/\s+/g, " ");
      if (!tips.includes(t)) tips.push(t);
    }
  }
  return [...new Set(tips)].slice(0, 16);
}

/** @param {string[]} tips */
export function renderMechanicsBulletsHtml(tips) {
  if (!tips.length) return "";
  return `
      <h3 id="guild-mechanics">Rules &amp; perks</h3>
      <ul>
${tips.map((t) => `        <li>${escapeHtml(t)}</li>`).join("\n")}
      </ul>`;
}

/** @param {string} s */
export function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** @param {string | null | undefined} infoText */
export function excerptInfoProseHtml(infoText) {
  if (!infoText || infoText.length < 40) return "";
  let text = infoText;
  const cutMarkers = [
    "Below is",
    "Armor Allowed",
    "Office    :",
    "Position :",
    "Positions:",
    "Benefits:",
    "Disadvantages",
    "Circle                 Member",
  ];
  for (const m of cutMarkers) {
    const i = text.indexOf(m);
    if (i > 80) {
      text = text.slice(0, i);
      break;
    }
  }
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 30 && !p.startsWith("//") && !/^There is no help/.test(p));
  if (!paras.length) return "";
  const body = paras
    .slice(0, 4)
    .map((p) => `      <p>${escapeHtml(p.replace(/\s+/g, " "))}</p>`)
    .join("\n");
  return `
      <h3 id="guild-lore">Lore &amp; notes (<code>help …info</code>)</h3>
${body}`;
}

/** @param {string} stats */
export function formatHelpStats(stats) {
  if (!stats) return stats;
  return stats
    .replace(/\b(\d+)\s+Strength\b/gi, "Str $1")
    .replace(/\b(\d+)\s+Dexterity\b/gi, "Dex $1")
    .replace(/\b(\d+)\s+Constitution\b/gi, "Con $1")
    .replace(/\b(\d+)\s+Intelligence\b/gi, "Int $1")
    .replace(/\b(\d+)\s+Wisdom\b/gi, "Wis $1")
    .replace(/\b(\d+)\s+Charisma\b/gi, "Cha $1");
}

/** @param {NonNullable<ReturnType<typeof parseMainHelp>>} main */
export function renderMainHelpKvHtml(main) {
  if (!main?.guild) return "";
  const schools = !main.schools || main.schools === "NA" ? "None" : main.schools;
  const rows = [
    ["Guild skills", main.skills],
    ["Magic schools", schools],
  ];
  if (main.bonuses) rows.push(["Guild bonuses", main.bonuses]);
  let html = `
      <h3>Skills &amp; schools</h3>
      <table class="wiki-kv">
        <tbody>
${rows.map(([k, v]) => `          <tr><th scope="row">${k}</th><td>${escapeHtml(v)}</td></tr>`).join("\n")}
        </tbody>
      </table>`;
  return html;
}

async function main() {
  const raw = JSON.parse(await readFile(RAW_PATH, "utf8"));
  const parsed = parseAllGuildHelp(raw);
  await writeFile(PARSED_PATH, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
  console.log(`parsed → ${path.relative(process.cwd(), PARSED_PATH)}`);
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) await main();