/**
 * Pull guild help from a running mudwithme hub (default http://127.0.0.1:8766).
 * Usage: MUD_HUB_URL=http://127.0.0.1:8766 node scripts/guild-help-fetch.mjs
 */
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GUILD_HELP_TOPIC } from "./guild-help-topics.mjs";
import { isMorePaused, isPagerEnterCommand, PAGER_ENTER_SENTINEL } from "./guild-help-pager.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");
const RAW_PATH = path.join(DATA_DIR, "guild-help-raw.json");

const HUB = (process.env.MUD_HUB_URL ?? "http://127.0.0.1:8766").replace(/\/$/, "");

/**
 * @param {string} text
 * @param {{ waitMs?: number; until?: "prompt" | "time" }} [opts]
 */
async function hubSend(text, opts = {}) {
  const waitMs = opts.waitMs ?? 8000;
  const wireText = isPagerEnterCommand(text) ? PAGER_ENTER_SENTINEL : text;
  const until = opts.until ?? "time";
  const r = await fetch(`${HUB}/api/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: wireText, who: "guild-help-fetch", waitMs, until }),
  });
  if (!r.ok) throw new Error(`hub ${r.status}: ${await r.text()}`);
  return /** @type {Promise<{ output?: string }>} */ (r.json());
}

/** Leave `more` only when scrollback shows we are still paged (not on every topic). */
async function escapePagerIfStuck() {
  const r = await fetch(`${HUB}/api/scrollback?lines=40&stripAnsi=1`);
  if (!r.ok) return;
  const data = await r.json();
  const tail = data.lines?.map((l) => l.text).join("\n") ?? "";
  if (isMorePaused(tail)) {
    await hubSend("q", { waitMs: 1500, until: "time" });
  }
}

const SOCIAL_LINE =
  /^[A-Z][\w'.-]+ (says|tells|gives|leaves|arrives|casts|concentrates|unwields|wields|steps|looks|extinguishes|wears|removes)\b/i;

/** @param {string} text */
export function cleanHelpOutput(text) {
  return text
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      if (!t) return true;
      if (t.startsWith(">>>")) return false;
      if (/^\[HP:/.test(t)) return false;
      if (SOCIAL_LINE.test(t)) return false;
      return true;
    })
    .join("\n")
    .replace(/\n=-=-=-=-= More[^\n]*\n/g, "\n")
    .replace(/^What \?\n/gm, "")
    .trim();
}

/**
 * @param {string[]} parts
 */
function combinedOutput(parts) {
  return cleanHelpOutput(parts.join("\n"));
}

/** @param {string} topic */
export async function fetchHelpTopic(topic) {
  await escapePagerIfStuck();
  const parts = [];
  let last = await hubSend(`help ${topic}`, { waitMs: 8000, until: "time" });
  parts.push(last.output ?? "");

  let guard = 0;
  while (isMorePaused(last.output ?? "") && guard++ < 80) {
    last = await hubSend(PAGER_ENTER_SENTINEL, { waitMs: 2500, until: "time" });
    parts.push(last.output ?? "");
  }

  if (isMorePaused(combinedOutput(parts))) {
    await hubSend("q", { waitMs: 1500, until: "time" });
  }

  const combined = combinedOutput(parts);
  if (/^There is no help file called /.test(combined)) return null;
  return combined;
}

/** @param {string} topic */
export async function fetchGuildHelpBundle(topic) {
  /** @type {{ main: string | null; info: string | null; spells: string | null; cmds: string | null }} */
  const out = { main: null, info: null, spells: null, cmds: null };
  out.main = await fetchHelpTopic(topic);
  for (const suffix of [".info", ".spells", ".cmds"]) {
    out[suffix.slice(1)] = await fetchHelpTopic(`${topic}${suffix}`);
  }
  return out;
}

async function main() {
  /** @type {Record<string, Awaited<ReturnType<typeof fetchGuildHelpBundle>> & { topic: string; fetchedAt: string }>} */
  const raw = {};
  const slugs = Object.keys(GUILD_HELP_TOPIC);
  for (const slug of slugs) {
    const topic = GUILD_HELP_TOPIC[slug];
    process.stderr.write(`${slug} (${topic})…\n`);
    raw[slug] = {
      topic,
      fetchedAt: new Date().toISOString(),
      ...(await fetchGuildHelpBundle(topic)),
    };
  }
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(RAW_PATH, `${JSON.stringify(raw, null, 2)}\n`, "utf8");
  console.log(`wrote ${path.relative(process.cwd(), RAW_PATH)} (${slugs.length} guilds)`);
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  await main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}