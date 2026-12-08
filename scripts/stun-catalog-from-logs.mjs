#!/usr/bin/env node
/**
 * Scan mudwithme session logs for stun episodes and explicit stun lines.
 * Usage: node scripts/stun-catalog-from-logs.mjs
 */
import fs from "fs";
import path from "path";
import readline from "readline";
import os from "os";

const LOG_DIRS = ["/tmp", path.join(os.homedir(), ".mudwithme-vpn/state")];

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
if (fs.existsSync(archivePath)) paths.push(archivePath);

const ansi = /\x1b\[[0-9;]*[a-zA-Z]/g;
const strip = (s) => s.replace(ansi, "").trim();
const isMeta = (L) =>
  !L ||
  L.startsWith("[HP:") ||
  L.startsWith(">>>") ||
  L.startsWith("[mudwithme]") ||
  L.startsWith("[Group]") ||
  L.startsWith("[Dec ");

const PC = new Set([
  "You",
  "Wybie",
  "Fiz",
  "Zurker",
  "Arnie",
  "Spencer",
  "Hero",
  "Lorax",
  "Etude",
  "Raditz",
  "Bondeth",
  "Kof",
  "Hiften",
  "Strat",
  "Nao",
  "Esmira",
  "Ash",
  "Aria",
  "Odessa",
  "Teflon",
  "Arilay",
  "Sassman",
  "Petrus",
  "Frougus",
  "Sinistrad",
]);

function mobFromLine(L) {
  if (isMeta(L) || L.startsWith("You ")) return null;
  const m = L.match(
    /^(?:The )?([A-Z][A-Za-z' -]{1,45}?)\s+(?:bites|punches|slashes|kicks|claws|casts|swings|smashes|crushes|stabs|lets out|glares|tries|roars|hits|does|breathes|headbutts)/i,
  );
  if (!m || PC.has(m[1].trim())) return null;
  return m[1].trim();
}

function slavesNear(lines, i) {
  for (let j = i; j >= Math.max(0, i - 60); j--) {
    if (/Elven slave/i.test(lines[j])) return "Elven slave";
    if (/Goblin slave/i.test(lines[j])) return "Goblin slave";
    if (/Orc slave/i.test(lines[j])) return "Orc slave";
    if (/Human slave/i.test(lines[j])) return "Human slave";
  }
  return null;
}

function normalizeSource(source) {
  if (!source) return "Unknown";
  if (source.endsWith(" (headbutt)")) return source.replace(" (headbutt)", " (headbutt stun)");
  return source;
}

async function analyze(filePaths) {
  const episodes = new Map();
  const explicit = new Map();

  for (const file of filePaths) {
    const lines = [];
    const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
    for await (const raw of rl) lines.push(strip(raw));
    let inStun = false;

    for (let i = 0; i < lines.length; i++) {
      const L = lines[i];
      if (/^You are stunned by the (.+?)'s/i.test(L)) {
        const n = L.match(/^You are stunned by the (.+?)'s/i)[1];
        explicit.set(n, (explicit.get(n) || 0) + 1);
      }
      if (/violently broken from your concentration/i.test(L)) {
        const s = slavesNear(lines, i) || "Concentration break (casting interrupted)";
        explicit.set(s, (explicit.get(s) || 0) + 1);
      }
      if (/out of the bushes.*You are stunned!/i.test(L)) {
        explicit.set("Trip wire (exit trap)", (explicit.get("Trip wire (exit trap)") || 0) + 1);
      }

      if (!/^You are stunned and unable/i.test(L)) {
        inStun = false;
        continue;
      }
      if (inStun) continue;
      inStun = true;

      let source = null;
      for (let j = i - 1; j >= Math.max(0, i - 45); j--) {
        const p = lines[j];
        if (isMeta(p)) continue;
        if (/trip wire|out of the bushes.*stunned/i.test(p)) {
          source = "Trip wire (exit trap)";
          break;
        }
        if (/stunned by the (.+?)'s/i.test(p)) {
          source = p.match(/stunned by the (.+?)'s/i)[1];
          break;
        }
        if (/violently broken from your concentration/i.test(p)) {
          source = slavesNear(lines, j) || "Concentration break (casting interrupted)";
          break;
        }
        if (/prepares to headbutt/i.test(p)) {
          source = (slavesNear(lines, j) || "Slave") + " (headbutt)";
          break;
        }
      }
      if (!source) {
        for (let j = i - 1; j >= Math.max(0, i - 45); j--) {
          const mob = mobFromLine(lines[j]);
          if (mob) {
            source = mob;
            break;
          }
        }
      }
      const key = normalizeSource(source || "Unknown");
      episodes.set(key, (episodes.get(key) || 0) + 1);
    }
  }
  return { episodes, explicit };
}

const result = await analyze(paths);
const skip = new Set(["Unknown", "Your protection from"]);
const merged = [...result.episodes.entries()]
  .filter(([k]) => !skip.has(k))
  .sort((a, b) => b[1] - a[1]);

console.log(
  JSON.stringify(
    {
      logFiles: paths.length,
      dates: [...byDate.keys()].sort(),
      episodes: Object.fromEntries(merged),
      explicit: Object.fromEntries([...result.explicit.entries()].sort((a, b) => b[1] - a[1])),
    },
    null,
    2,
  ),
);