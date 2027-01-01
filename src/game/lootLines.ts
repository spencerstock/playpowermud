/** Parse loot and related item lines from Powermud output (no automation). */

const LOOT_LINE = /^You get (.+?) from (?:the )?corpse\b/gim;
const CORPSE_COINS = /You get (\d+) drakaan\b/gi;

/** Strip leading article / qty and normalize for map keys. */
export function itemValueKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/^(?:an?|the)\s+/i, "")
    .replace(/\s*\[[^\]]*\]\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Item names from `You get … from the corpse` lines. */
export function parseLootItemNames(text: string): string[] {
  const out: string[] = [];
  if (!text) return out;
  for (const m of text.matchAll(LOOT_LINE)) {
    for (const part of m[1]!.split(/,\s*(?:and\s+)?|\s+and\s+(?=(?:\d+|an?|the)\s)/i)) {
      const pm = part.trim().match(/^(?:(\d+|an?|the) )?(.+)$/i);
      if (!pm) continue;
      const name = pm[2]!.trim();
      if (!name || /^(?:drakaan|coins?|gold|silver|copper|platinum)$/i.test(name.split(/\s+/).pop() ?? "")) continue;
      const n = pm[1] && /^\d+$/.test(pm[1]!) ? Number(pm[1]) : 1;
      for (let i = 0; i < Math.min(n, 20); i++) out.push(name);
    }
  }
  return out;
}

export function parseCorpseCurrency(text: string): number {
  let n = 0;
  if (!text) return 0;
  for (const m of text.matchAll(CORPSE_COINS)) n += Number(m[1]);
  return n;
}
