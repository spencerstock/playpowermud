import { itemValueKey } from "../game/lootLines.js";

export type LootSeenEntry = {
  name: string;
  key: string;
  lootedCount: number;
  lastLootedAt?: string;
  seenCount: number;
  lastSeenAt?: string;
  /** Optional sell value from wiki item-values.json when known. */
  sellPrice?: number | null;
  magic?: boolean;
  worthless?: boolean;
};

export type WikiItemValue = {
  name: string;
  price?: number | null;
  maxPrice?: number | null;
  worthless?: boolean;
  magic?: boolean;
};

const LS_PREFIX = "playpowermud-loot-seen:";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function storageRef(s?: StorageLike): StorageLike | null {
  if (s) return s;
  return typeof localStorage === "undefined" ? null : localStorage;
}

function charKey(character: string | null | undefined): string {
  const raw = (character ?? "").trim();
  if (!raw) return "_session";
  return raw.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 64) || "_session";
}

export function lootSeenKey(character: string | null | undefined): string {
  return LS_PREFIX + charKey(character);
}

export class LootSeenStore {
  private readonly getCharacter: () => string | null | undefined;
  private readonly storage: StorageLike | null;
  private memoryKey: string | null = null;
  private entries = new Map<string, LootSeenEntry>();
  private wikiByKey = new Map<string, WikiItemValue>();

  constructor(opts: { getCharacter: () => string | null | undefined; storage?: StorageLike }) {
    this.getCharacter = opts.getCharacter;
    this.storage = storageRef(opts.storage);
    this.reload();
  }

  setWikiValues(items: readonly WikiItemValue[]): void {
    this.wikiByKey.clear();
    for (const it of items) {
      const key = itemValueKey(it.name);
      if (key) this.wikiByKey.set(key, it);
    }
  }

  onCharacterMaybeChanged(): void {
    const key = charKey(this.getCharacter());
    if (key === this.memoryKey) return;
    this.memoryKey = null;
    this.reload();
  }

  list(): LootSeenEntry[] {
    this.reload();
    return [...this.entries.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  markLooted(names: readonly string[], at = new Date().toISOString()): void {
    this.reload();
    let changed = false;
    for (const name of names) {
      const key = itemValueKey(name);
      if (!key) continue;
      const wiki = this.wikiByKey.get(key);
      const prev = this.entries.get(key);
      const next: LootSeenEntry = {
        name: prev?.name ?? name,
        key,
        lootedCount: (prev?.lootedCount ?? 0) + 1,
        lastLootedAt: at,
        seenCount: (prev?.seenCount ?? 0) + 1,
        lastSeenAt: at,
        sellPrice: wiki?.price ?? wiki?.maxPrice ?? prev?.sellPrice ?? null,
        magic: wiki?.magic ?? prev?.magic,
        worthless: wiki?.worthless ?? prev?.worthless,
      };
      this.entries.set(key, next);
      changed = true;
    }
    if (changed) this.flush();
  }

  markSeen(names: readonly string[], at = new Date().toISOString()): void {
    this.reload();
    let changed = false;
    for (const name of names) {
      const key = itemValueKey(name);
      if (!key) continue;
      const wiki = this.wikiByKey.get(key);
      const prev = this.entries.get(key);
      const next: LootSeenEntry = {
        name: prev?.name ?? name,
        key,
        lootedCount: prev?.lootedCount ?? 0,
        lastLootedAt: prev?.lastLootedAt,
        seenCount: (prev?.seenCount ?? 0) + 1,
        lastSeenAt: at,
        sellPrice: wiki?.price ?? wiki?.maxPrice ?? prev?.sellPrice ?? null,
        magic: wiki?.magic ?? prev?.magic,
        worthless: wiki?.worthless ?? prev?.worthless,
      };
      this.entries.set(key, next);
      changed = true;
    }
    if (changed) this.flush();
  }

  private storageKey(): string {
    return lootSeenKey(this.getCharacter());
  }

  private reload(): void {
    const key = charKey(this.getCharacter());
    if (this.memoryKey === key) return;
    this.memoryKey = key;
    this.entries.clear();
    const storage = this.storage;
    if (!storage) return;
    try {
      const raw = storage.getItem(this.storageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw) as { items?: LootSeenEntry[] };
      for (const it of parsed.items ?? []) {
        if (!it?.key) continue;
        this.entries.set(it.key, it);
      }
    } catch {
      /* ignore */
    }
  }

  private flush(): void {
    const storage = this.storage;
    if (!storage) return;
    try {
      storage.setItem(this.storageKey(), JSON.stringify({ items: this.list() }));
    } catch {
      /* ignore */
    }
  }
}
