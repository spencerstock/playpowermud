import { parseSkillTrainRow, type SkillTrainRow } from "./skillTrainTable.js";

export type CachedSkillTrainCost = {
  cost1: number;
  cost10: number;
  /** x10 column was `Skill Maximum` (or similar); rank progress is not meaningful. */
  cost10Capped?: boolean;
  /** When this cost was last seen from a trainer `cost` table (ms). */
  at: number;
};

const LS_PREFIX = "playpowermud-skill-train-costs:";

function normSkillName(name: string): string {
  return name.trim().toLowerCase();
}

export function safeCharacterFileName(character: string | null | undefined): string {
  const raw = (character ?? "").trim();
  if (!raw) return "_session";
  const safe = raw.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 64);
  return safe || "_session";
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function storageRef(s?: StorageLike): StorageLike | null {
  if (s) return s;
  return typeof localStorage === "undefined" ? null : localStorage;
}

export type SkillTrainCostStoreOptions = {
  getCharacter: () => string | null | undefined;
  storage?: StorageLike;
};

/**
 * Last trainer `cost` per skill (1-point and 10-point columns), keyed by normalized skill name.
 * Persisted per character in localStorage so `skills` can show train progress after a trainer visit.
 */
export class SkillTrainCostStore {
  private readonly getCharacter: () => string | null | undefined;
  private readonly storage: StorageLike | null;
  private memoryKey: string | null = null;
  private costs = new Map<string, CachedSkillTrainCost>();

  constructor(opts: SkillTrainCostStoreOptions) {
    this.getCharacter = opts.getCharacter;
    this.storage = storageRef(opts.storage);
    this.reloadForCharacter();
  }

  onCharacterMaybeChanged(): void {
    const key = safeCharacterFileName(this.getCharacter() ?? null);
    if (key === this.memoryKey) return;
    this.memoryKey = null;
    this.reloadForCharacter();
  }

  get(skillName: string): CachedSkillTrainCost | undefined {
    this.reloadForCharacter();
    return this.costs.get(normSkillName(skillName));
  }

  /** Merge rows from a trainer table; writes storage when anything changes. */
  mergeTrainRows(rows: readonly SkillTrainRow[], at = Date.now()): void {
    this.reloadForCharacter();
    let changed = false;
    for (const row of rows) {
      if (row.cost1 <= 0 || row.cost1Text) continue;
      const key = normSkillName(row.name);
      const prev = this.costs.get(key);
      const cost10Capped = Boolean(row.cost10Text);
      const cost10 = cost10Capped ? (prev?.cost10 ?? 0) : row.cost10;
      if (!cost10Capped && cost10 <= 0) continue;
      const next: CachedSkillTrainCost = {
        cost1: row.cost1,
        cost10: cost10Capped ? cost10 : row.cost10,
        ...(cost10Capped ? { cost10Capped: true } : {}),
        at,
      };
      if (
        prev?.cost1 === next.cost1 &&
        prev?.cost10 === next.cost10 &&
        Boolean(prev?.cost10Capped) === Boolean(next.cost10Capped)
      ) {
        continue;
      }
      this.costs.set(key, next);
      changed = true;
    }
    if (changed) this.flush();
  }

  /** Scan MUD output for Loreman-style `cost` lines (works on paginated chunks). */
  updateFromMudText(text: string, at = Date.now()): void {
    if (!text) return;
    const rows: SkillTrainRow[] = [];
    for (const line of text.split("\n")) {
      const row = parseSkillTrainRow(line);
      if (row) rows.push(row);
    }
    if (rows.length) this.mergeTrainRows(rows, at);
  }

  private storageKey(): string {
    const key = this.memoryKey ?? safeCharacterFileName(this.getCharacter() ?? null);
    return LS_PREFIX + key;
  }

  private reloadForCharacter(): void {
    const key = safeCharacterFileName(this.getCharacter() ?? null);
    if (this.memoryKey === key) return;
    this.memoryKey = key;
    this.costs.clear();
    const storage = this.storage;
    if (!storage) return;
    try {
      const rawText = storage.getItem(this.storageKey());
      if (!rawText) return;
      const raw = JSON.parse(rawText) as { costs?: Record<string, CachedSkillTrainCost> };
      for (const [name, v] of Object.entries(raw.costs ?? {})) {
        if (!v || typeof v.cost1 !== "number" || typeof v.cost10 !== "number") continue;
        this.costs.set(normSkillName(name), {
          cost1: v.cost1,
          cost10: v.cost10,
          ...(v.cost10Capped ? { cost10Capped: true } : {}),
          at: typeof v.at === "number" ? v.at : 0,
        });
      }
    } catch {
      /* corrupt — start fresh in memory */
    }
  }

  private flush(): void {
    const storage = this.storage;
    if (!storage) return;
    const costs: Record<string, CachedSkillTrainCost> = {};
    for (const [k, v] of this.costs) costs[k] = v;
    try {
      storage.setItem(this.storageKey(), JSON.stringify({ costs }));
    } catch {
      /* quota / private mode */
    }
  }
}
