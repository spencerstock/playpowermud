/** Tab completion from recent typed words and things seen in the room. */

const WORD = /[A-Za-z][A-Za-z0-9'_-]{1,47}/g;
const MAX_RECENT = 200;
const MAX_ROOM = 80;

export type TabCompleteSources = {
  recentWords: readonly string[];
  roomWords: readonly string[];
};

export function pushRecentWords(into: string[], text: string, max = MAX_RECENT): void {
  const plain = text.replace(/\x1b\[[0-9;]*m/g, " ");
  for (const m of plain.matchAll(WORD)) {
    const w = m[0]!;
    if (w.length < 2) continue;
    const lower = w.toLowerCase();
    const idx = into.findIndex((x) => x.toLowerCase() === lower);
    if (idx >= 0) into.splice(idx, 1);
    into.push(w);
  }
  while (into.length > max) into.shift();
}

/** Extract likely NPC / item / player tokens from a look / room block. */
export function extractRoomEntityWords(text: string, max = MAX_ROOM): string[] {
  const plain = text.replace(/\x1b\[[0-9;]*m/g, "");
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string) => {
    const w = raw.trim();
    if (w.length < 2 || w.length > 48) return;
    const key = w.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(w);
  };

  for (const line of plain.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    // "A goblin is standing here." / "Bob the Fighter is here."
    const standing = /^(?:An?|The)\s+(.+?)\s+(?:is|are)\s+(?:standing|sitting|resting|here)\b/i.exec(t);
    if (standing) {
      for (const part of standing[1]!.split(/\s+and\s+/i)) add(part.replace(/^an?\s+/i, "").split(/\s+/)[0]!);
      continue;
    }
    const playerHere = /^([A-Z][A-Za-z0-9'_-]+(?:\s+[A-Z][A-Za-z0-9'_-]+)*)\s+is here\.?$/i.exec(t);
    if (playerHere) {
      add(playerHere[1]!.split(/\s+/)[0]!);
      continue;
    }
    // Inventory-ish: "a rusty sword", "the bag of holding"
    const item = /^(?:You see|There is|There are)\s+(?:an?\s+|the\s+)?(.+?)(?:\.|$)/i.exec(t);
    if (item) {
      const first = item[1]!.replace(/[,.].*$/, "").trim().split(/\s+/).slice(0, 3).join(" ");
      add(first.split(/\s+/).pop()!);
    }
  }
  return out.slice(0, max);
}

export function mergeRoomWords(into: string[], words: string[], max = MAX_ROOM): void {
  for (const w of words) {
    const key = w.toLowerCase();
    const idx = into.findIndex((x) => x.toLowerCase() === key);
    if (idx >= 0) into.splice(idx, 1);
    into.push(w);
  }
  while (into.length > max) into.shift();
}

function scoreCandidate(name: string, prefix: string): number {
  const n = name.toLowerCase();
  const p = prefix.toLowerCase();
  if (!p) return 0;
  if (n === p) return 10_000;
  if (n.startsWith(p)) return 5_000 + Math.min(100, n.length);
  if (n.includes(p)) return 1_000 + Math.min(100, n.length);
  return -1;
}

/** Complete the word before the caret; cycles through matches on repeated Tab. */
export function tabCompleteWord(
  line: string,
  cursor: number,
  sources: TabCompleteSources,
  cycleIndex = 0,
): { text: string; cursor: number; matches: string[]; index: number } | null {
  const left = line.slice(0, cursor);
  const m = /([A-Za-z0-9'_-]+)$/.exec(left);
  if (!m) return null;
  const prefix = m[1]!;
  if (prefix.length < 1) return null;
  const start = cursor - prefix.length;
  const pool = [...sources.roomWords, ...sources.recentWords];
  const ranked = new Map<string, { name: string; score: number }>();
  for (const name of pool) {
    const score = scoreCandidate(name, prefix);
    if (score < 0) continue;
    const key = name.toLowerCase();
    const prev = ranked.get(key);
    if (!prev || score > prev.score) ranked.set(key, { name, score });
  }
  const matches = [...ranked.values()]
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map((r) => r.name);
  if (!matches.length) return null;
  const index = ((cycleIndex % matches.length) + matches.length) % matches.length;
  const pick = matches[index]!;
  const text = line.slice(0, start) + pick + line.slice(cursor);
  return { text, cursor: start + pick.length, matches, index };
}
