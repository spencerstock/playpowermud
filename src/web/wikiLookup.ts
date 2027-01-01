export type WikiSearchHit = {
  url: string;
  title: string;
  score: number;
  snippet?: string;
};

/** Extensionless wiki URL helper that works in Node tests (no `window`). */
function normalizeHitUrl(path: string): string {
  try {
    const url = new URL(path, "http://local");
    let p = url.pathname;
    if (p.endsWith("/index.html")) p = p.slice(0, -"/index.html".length) || "/wiki";
    else if (p.endsWith(".html")) p = p.slice(0, -".html".length);
    if (p === "/wiki/index") p = "/wiki";
    return `${p}${url.search}${url.hash}`;
  } catch {
    return path;
  }
}

export type WikiIndexEntry = {
  url: string;
  title: string;
  headings?: string[];
  text?: string;
};

let cachedIndex: WikiIndexEntry[] | null = null;
let loadPromise: Promise<WikiIndexEntry[]> | null = null;

export async function loadWikiIndex(fetchImpl: typeof fetch = fetch): Promise<WikiIndexEntry[]> {
  if (cachedIndex) return cachedIndex;
  if (!loadPromise) {
    loadPromise = (async () => {
      const res = await fetchImpl("/wiki/wiki-search-index.json");
      if (!res.ok) throw new Error(`Wiki search index unavailable (${res.status})`);
      const json = (await res.json()) as WikiIndexEntry[];
      cachedIndex = Array.isArray(json) ? json : [];
      return cachedIndex;
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }
  return loadPromise;
}

/** Test helper: inject a fixture index. */
export function setWikiIndexForTests(entries: WikiIndexEntry[] | null): void {
  cachedIndex = entries;
  loadPromise = entries ? Promise.resolve(entries) : null;
}

function scoreEntry(entry: WikiIndexEntry, terms: string[]): number {
  const title = entry.title.toLowerCase();
  const headings = (entry.headings ?? []).join("\n").toLowerCase();
  const text = (entry.text ?? "").toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (!term) continue;
    if (title === term) score += 40;
    else if (title.startsWith(term)) score += 28;
    else if (title.includes(term)) score += 18;
    if (headings.includes(term)) score += 10;
    if (text.includes(term)) score += 4;
  }
  return score;
}

export function searchWikiIndex(index: readonly WikiIndexEntry[], query: string, limit = 12): WikiSearchHit[] {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!terms.length) return [];
  const ranked: WikiSearchHit[] = [];
  for (const entry of index) {
    const score = scoreEntry(entry, terms);
    if (score <= 0) continue;
    const text = entry.text ?? "";
    const first = terms[0]!;
    const at = text.toLowerCase().indexOf(first);
    const snippet =
      at >= 0
        ? text.slice(Math.max(0, at - 40), Math.min(text.length, at + 120)).replace(/\s+/g, " ").trim()
        : text.slice(0, 120).replace(/\s+/g, " ").trim();
    ranked.push({
      url: normalizeHitUrl(entry.url),
      title: entry.title,
      score,
      snippet: snippet || undefined,
    });
  }
  ranked.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return ranked.slice(0, limit);
}

export async function searchWiki(query: string, limit = 12): Promise<WikiSearchHit[]> {
  const index = await loadWikiIndex();
  return searchWikiIndex(index, query, limit);
}

export async function bestWikiMatch(term: string): Promise<WikiSearchHit | null> {
  const hits = await searchWiki(term, 5);
  return hits[0] ?? null;
}

/** Map mapper area ids / labels onto wiki pages when a clear match exists. */
const AREA_WIKI: Record<string, string> = {
  "newbie-arena": "/wiki/world/areas",
  newbie: "/wiki/world/areas",
  elinost: "/wiki/world/areas",
  kalinport: "/wiki/world/areas",
  merevia: "/wiki/world/areas",
  underdark: "/wiki/world/underdark",
  hollowmere: "/wiki/quests/hollowmere",
  toril: "/wiki/quests/toril",
};

export function areaWikiPath(areaSlugOrLabel: string): string | null {
  const key = areaSlugOrLabel.trim().toLowerCase().replace(/\s+/g, "-");
  if (!key) return null;
  if (AREA_WIKI[key]) return AREA_WIKI[key]!;
  const loose = areaSlugOrLabel.trim().toLowerCase();
  for (const [k, url] of Object.entries(AREA_WIKI)) {
    if (loose.includes(k.replace(/-/g, " ")) || loose.includes(k)) return url;
  }
  return null;
}
