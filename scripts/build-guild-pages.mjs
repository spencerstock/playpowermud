/**
 * Generate guild overview and per-guild wiki pages from scripts/guild-data.mjs.
 * Bastion keeps a hand-edited page at public/wiki/guilds/bastion.html.
 */
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { GUILD_DETAILS, GUILD_SECTIONS, RACE_GUILD_ROWS, guildPageHref } from "./guild-data.mjs";
import { helpTopicForSlug } from "./guild-help-topics.mjs";
import {
  formatHelpStats,
  parseMechanicsBullets,
  renderArmorTableHtml,
  renderCmdsTableHtml,
  renderMainHelpKvHtml,
  renderMechanicsBulletsHtml,
  renderOfficersTableHtml,
  renderSpellsTableHtml,
} from "./guild-help-parse.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GUILDS_DIR = path.join(__dirname, "..", "public", "wiki", "guilds");
const HELP_DIR = path.join(__dirname, "..", "public", "wiki", "reference", "help");
const PARSED_HELP_PATH = path.join(__dirname, "..", "data", "guild-help-parsed.json");

/** @type {Record<string, { main?: { races?: string; stats?: string; where?: string }; spells?: unknown[]; cmds?: string[]; officers?: { title: string; lines: string[] }[]; armor?: { slot: string; allowed: string }[] }> | null} */
let parsedGuildHelp = null;

async function loadParsedGuildHelp() {
  try {
    const text = await readFile(PARSED_HELP_PATH, "utf8");
    parsedGuildHelp = JSON.parse(text);
  } catch {
    parsedGuildHelp = null;
  }
}

/** @param {string} slug */
function renderFetchedGuildTables(slug) {
  if (!parsedGuildHelp?.[slug]) return "";
  const p = parsedGuildHelp[slug];
  let html = "";
  html += renderMechanicsBulletsHtml(parseMechanicsBullets(p.infoText));
  if (p.spells?.length) html += renderSpellsTableHtml(p.spells);
  if (p.cmds?.length) html += renderCmdsTableHtml(p.cmds);
  if (p.officers?.length) html += renderOfficersTableHtml(p.officers);
  if (p.armor?.length) html += renderArmorTableHtml(p.armor);
  return html;
}

/** @param {string} title @param {string} url */
function wikiRedirectHtml(title, url) {
  const safeUrl = url.replace(/"/g, "&quot;");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta http-equiv="refresh" content="0;url=${safeUrl}" />
<link rel="canonical" href="${safeUrl}" /><title>Moved</title></head><body><p>Moved to <a href="${safeUrl}">${title}</a>.</p></body></html>`;
}

/** @param {string} title @param {string} description */
function wikiShell(title, description, mainHtml) {
  return `<!DOCTYPE html>
<html lang="en" class="wiki-root">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="${description.replace(/"/g, "&quot;")}" />
    <title>${title} — Play Powermud wiki</title>
    <link rel="stylesheet" href="/style.css" />
    <link rel="stylesheet" href="/wiki/wiki.css" />
  </head>
  <body class="wiki-page">
    <a class="wiki-skip" href="#wiki-main">Skip to content</a>
    <header class="wiki-top">
      <h1><a href="/wiki/">playpowermud wiki</a></h1>
      <div class="wiki-top-actions">
        <button type="button" id="wiki-skin">Skin: Dark</button>
        <a href="/" class="primary">Play</a>
      </div>
    </header>

    <div id="wiki-nav-root"></div>

    <main class="wiki-main" id="wiki-main">
${mainHtml}
    </main>

    <footer class="wiki-foot">
      <p><a href="/wiki/">Wiki home</a> · <a href="/">Play Powermud</a></p>
    </footer>
    <script src="/wiki/wiki.js"></script>
  </body>
</html>
`;
}

/** Patron, profession points, and notes (skills/schools come from fetched help when present). */
/** @param {import("./guild-data.mjs").GuildDetail} detail */
export function renderGuildDetailMetaOnly(detail) {
  const rows = [];
  if (detail.bonuses) rows.push(["Guild bonuses", detail.bonuses]);
  if (detail.patron) rows.push(["Patron", `${detail.patron} (<a href="/wiki/guilds/races#immortals">immortals</a>)`]);
  rows.push([
    "Profession points",
    `${detail.points}${detail.lowerOnly ? " (lower professions only)" : ""} — <a href="/wiki/mechanics/professions#points">how points work</a>`,
  ]);
  let html = `
      <table class="wiki-kv">
        <tbody>
${rows.map(([k, v]) => `          <tr><th scope="row">${k}</th><td>${v}</td></tr>`).join("\n")}
        </tbody>
      </table>`;
  if (detail.notes?.length) {
    html += `\n      <ul>\n${detail.notes.map((n) => `        <li>${n}</li>`).join("\n")}\n      </ul>`;
  }
  return html;
}

/** @param {import("./guild-data.mjs").GuildDetail} detail */
export function renderGuildDetail(detail) {
  const rows = [
    ["Guild skills", detail.skills],
    ["Magic schools", detail.schools],
  ];
  if (detail.bonuses) rows.push(["Guild bonuses", detail.bonuses]);
  if (detail.patron) rows.push(["Patron", `${detail.patron} (<a href="/wiki/guilds/races#immortals">immortals</a>)`]);
  rows.push([
    "Profession points",
    `${detail.points}${detail.lowerOnly ? " (lower professions only)" : ""} — <a href="/wiki/mechanics/professions#points">how points work</a>`,
  ]);
  let html = `
      <h3>From <code>help</code></h3>
      <table class="wiki-kv">
        <tbody>
${rows.map(([k, v]) => `          <tr><th scope="row">${k}</th><td>${v}</td></tr>`).join("\n")}
        </tbody>
      </table>`;
  if (detail.notes?.length) {
    html += `\n      <ul>\n${detail.notes.map((n) => `        <li>${n}</li>`).join("\n")}\n      </ul>`;
  }
  return html;
}

/** @param {import("./guild-data.mjs").Guild & { page?: string }} guild @param {string} category */
function renderGuildPage(guild, category) {
  const href = guildPageHref(guild);
  const desc = `${guild.name}: races, minimum stats, location, and guild notes from in-game help.`;
  const topic = helpTopicForSlug(guild.slug) ?? guild.help;
  const fromGame = parsedGuildHelp?.[guild.slug]?.main;
  const races = fromGame?.races || guild.races;
  const stats = formatHelpStats(fromGame?.stats) || guild.stats;
  const where = fromGame?.where || guild.where;
  let body = `<h2>${guild.name}</h2>
      <p class="wiki-lede">${category} guild in Powermud. Join at 500+ exp (Merchants are the exception). At the recruiter, type <code>info</code> for the joining task. Details in-game: <code>help ${topic}</code>.</p>
      <table>
        <thead><tr><th>Races</th><th>Minimum stats</th><th>Where</th></tr></thead>
        <tbody>
          <tr><td>${races}</td><td>${stats}</td><td>${where}</td></tr>
        </tbody>
      </table>
      <p>${guild.description}</p>`;
  const detail = GUILD_DETAILS[guild.slug];
  const parsed = parsedGuildHelp?.[guild.slug];
  if (parsed?.main?.guild) {
    body += renderMainHelpKvHtml(parsed.main);
    if (detail) {
      const meta = renderGuildDetailMetaOnly(detail);
      if (meta) body += meta;
    }
  } else if (detail) {
    body += renderGuildDetail(detail);
  }
  body += renderFetchedGuildTables(guild.slug);
  if (guild.closed) {
    body += `\n      <div class="wiki-callout"><strong>Closed guild.</strong> In-game help says new members cannot join.</div>`;
  }
  if (guild.experienced) {
    body += `\n      <div class="wiki-callout">In-game help marks this guild as suited to experienced players.</div>`;
  }
  body += `
      <div class="wiki-see-also">
        <h2>See also</h2>
        <ul>
          <li><a href="/wiki/guilds">All guilds</a></li>
          <li><a href="/wiki/guilds/races">Races</a></li>
          <li><a href="/wiki/guilds#race-guild">Which race for which guild</a></li>
          <li><a href="/wiki/mechanics/professions">Professions</a></li>
          <li><a href="/wiki/mechanics/magic">Magic</a></li>
        </ul>
      </div>`;
  return wikiShell(guild.name, desc, body);
}

function renderIndex() {
  let sections = "";
  for (const section of GUILD_SECTIONS) {
    sections += `<h3>${section.title}</h3>\n<table>\n<thead><tr><th>Guild</th><th>Races</th><th>Minimum stats</th><th>Where</th></tr></thead>\n<tbody>\n`;
    for (const guild of section.guilds) {
      const href = guildPageHref(guild);
      const id = guild.slug === "celtian-battlemages" ? ' id="battlemages"' : "";
      sections += `<tr><td><a${id} href="${href}">${guild.name}</a></td><td>${guild.races}</td><td>${guild.stats}</td><td>${guild.where}</td></tr>\n`;
    }
    sections += `</tbody>\n</table>\n`;
  }

  let raceRows = "";
  for (const row of RACE_GUILD_ROWS) {
    raceRows += `<tr><td>${row.race}</td><td>${row.guilds}</td></tr>\n`;
  }

  const main = `<p class="wiki-lede">From in-game guild help. Join at 500+ exp (Merchants are the exception). At the recruiter, type <code>info</code> for the joining task. This page is the comparison: races, minimum stats, and where. Open a guild for its full skill list, magic schools, patron and profession points.</p>
<h2>Guilds</h2>
${sections}
<div class="wiki-callout"><strong>Skills don't always carry over.</strong> Some skills stop working when you join a guild. For example, a mage guild loses Slash, so check <code>help &lt;guild&gt;</code> before you train a weapon type in the arena. Blunt and Pierce carry into almost every guild.</div>

<h3 id="guildhouse-items">Guildhouse items</h3>
<p>A guildmaster can buy items for the guildhouse (<code>help guild_items</code>). Only one of each type per guildhouse. Upgrading costs the price difference plus 25%. Rangers, Highlanders and Monks can't buy any of them.</p>
<table>
<thead><tr><th>Item</th><th>What it does</th><th>Delay</th><th>Cost</th><th>Who</th></tr></thead>
<tbody>
<tr><td>Bowl of Scrying</td><td>Scry any player</td><td>2–4 min</td><td>250,000</td><td>Spellcasting guilds; members who cast only</td></tr>
<tr><td>Bowl of Enhanced Scrying</td><td>Scry, plus rough health</td><td>3–5 min</td><td>500,000</td><td>Spellcasting guilds; members who cast only</td></tr>
<tr><td>Magic Telescope</td><td>Scry any player; anyone can use it</td><td>2–4 min</td><td>500,000</td><td>All</td></tr>
<tr><td>Enhanced Magic Telescope</td><td>Scry, plus rough health; anyone can use it</td><td>3–5 min</td><td>750,000</td><td>All</td></tr>
<tr><td>Healing Statue (Good / Evil / Neutral)</td><td>Heal to full HP, members of that alignment</td><td>15–20 min</td><td>200,000</td><td>Good: not the evil clerics. Evil: not Church, Eli or Knights. Neutral: non-clerical guilds, not Knights</td></tr>
<tr><td>Healing Statue (Any)</td><td>Heal any member to full HP</td><td>15–20 min</td><td>500,000</td><td>All</td></tr>
<tr><td>Teleporter, 2 locations</td><td>Teleport to one of 2 set spots</td><td>5–10 min</td><td>1,000,000</td><td>All</td></tr>
<tr><td>Teleporter, 4 locations</td><td>Teleport to one of 4 set spots</td><td>5–10 min</td><td>1,500,000</td><td>Spellcasting guilds (not Knights)</td></tr>
</tbody>
</table>
<p>Scrying fails on a player under Forbiddance.</p>

<h3 id="race-guild">Which race for which guild</h3>
<p class="wiki-lede">The joinable-guilds list from <code>help guilds</code>.</p>
<table>
<thead><tr><th>Race</th><th>Guilds it can join</th></tr></thead>
<tbody>
${raceRows}</tbody>
</table>

      <div class="wiki-see-also">
        <h2>See also</h2>
        <ul>
          <li><a href="/wiki/guilds/races">Races</a></li>
          <li><a href="/wiki/mechanics/professions">Professions</a></li>
          <li><a href="/wiki/mechanics/magic">Magic</a></li>
        </ul>
      </div>`;

  return wikiShell(
    "Guilds",
    "Powermud guilds: races, minimum stats, and locations.",
    main,
  );
}

async function main() {
  await loadParsedGuildHelp();
  await rm(path.join(__dirname, "..", "public", "wiki", "reference", "guild-help"), {
    recursive: true,
    force: true,
  }).catch(() => {});
  await writeFile(path.join(GUILDS_DIR, "index.html"), renderIndex(), "utf8");

  let count = 1;
  for (const section of GUILD_SECTIONS) {
    for (const guild of section.guilds) {
      if (guild.slug === "bastion") continue;
      const file = `${guild.slug}.html`;
      await writeFile(path.join(GUILDS_DIR, file), renderGuildPage(guild, section.title), "utf8");
      count += 1;
    }
  }
  let helpRedirects = 0;
  for (const section of GUILD_SECTIONS) {
    for (const guild of section.guilds) {
      const target = guildPageHref(guild);
      await writeFile(
        path.join(HELP_DIR, `${guild.help}.html`),
        wikiRedirectHtml(guild.name, target),
        "utf8",
      );
      helpRedirects += 1;
    }
  }

  console.log(
    `guild pages: wrote index + ${count - 1} guild pages + ${helpRedirects} help routes → ${path.relative(process.cwd(), GUILDS_DIR)}`,
  );
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) await main();

export { renderGuildPage, renderIndex };
