/**
 * PowerMUD foe condition words from combat status lines
 * (`Attacker : extremely poor`). Same scale as proficiency.
 */

export const ENEMY_CONDITIONS = [
  "almost nonexistent",
  "extremely poor",
  "very poor",
  "poor",
  "ok",
  "fair",
  "good",
  "very good",
  "extremely good",
  "excellent",
  "perfect",
] as const;

export type EnemyCondition = (typeof ENEMY_CONDITIONS)[number];

export type EnemyConditionTone = "critical" | "bad" | "mid" | "good" | "great" | "unknown";

const RANK: ReadonlyMap<string, number> = new Map(ENEMY_CONDITIONS.map((c, i) => [c, i]));

export function normalizeEnemyCondition(raw: string | null | undefined): string | null {
  const t = raw?.trim().toLowerCase().replace(/\s+/g, " ");
  return t || null;
}

export function enemyConditionRank(raw: string | null | undefined): number | null {
  const t = normalizeEnemyCondition(raw);
  if (!t) return null;
  return RANK.has(t) ? (RANK.get(t) as number) : null;
}

/** Color band for the foe chip (lower rank = weaker foe = greener for the player). */
export function enemyConditionTone(raw: string | null | undefined): EnemyConditionTone {
  const rank = enemyConditionRank(raw);
  if (rank == null) return "unknown";
  if (rank <= 2) return "great";
  if (rank <= 4) return "good";
  if (rank <= 6) return "mid";
  if (rank <= 8) return "bad";
  return "critical";
}
