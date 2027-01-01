/** Long skill cooldowns read from MUD lines and shown on the status bar. */

export type SkillCooldownDef = {
  id: string;
  /** Tooltip, e.g. "Globe of Darkness". */
  label: string;
  /** Compact label drawn next to the character name. */
  short: string;
  ms: number;
  pattern: RegExp;
};

export type ActiveSkillCooldown = {
  id: string;
  label: string;
  short: string;
  /** Epoch ms when the skill can be used again. */
  until: number;
};

/**
 * Globe of Darkness: a landed cast or a resist both spend the skill.
 * "You feel you must wait…" is not included — that line does not say how long is left.
 */
export const SKILL_COOLDOWNS: readonly SkillCooldownDef[] = [
  {
    id: "globe",
    label: "Globe of Darkness",
    short: "globe",
    ms: 36_000,
    pattern: /resists the Globe of Darkness|will a Globe of Darkness/i,
  },
];

const ANSI = /\x1b\[[0-9;]*m/g;

export function skillCooldownsInText(text: string): SkillCooldownDef[] {
  const plain = text.replace(ANSI, "");
  return SKILL_COOLDOWNS.filter((s) => s.pattern.test(plain));
}

/** Whole seconds still showing, rounded up so a fresh 36s cooldown reads 36. */
export function cooldownSecondsLeft(until: number, now = Date.now()): number {
  const left = Math.ceil((until - now) / 1000);
  return left > 0 ? left : 0;
}

/** Apply matching cooldowns into a map keyed by skill id. */
export function noteSkillCooldowns(
  text: string,
  into: Map<string, ActiveSkillCooldown>,
  now = Date.now(),
): ActiveSkillCooldown[] {
  const matched = skillCooldownsInText(text);
  const armed: ActiveSkillCooldown[] = [];
  for (const def of matched) {
    const next: ActiveSkillCooldown = {
      id: def.id,
      label: def.label,
      short: def.short,
      until: now + def.ms,
    };
    into.set(def.id, next);
    armed.push(next);
  }
  return armed;
}

/** Drop expired entries; return the remaining active list sorted by until. */
export function activeSkillCooldowns(
  map: Map<string, ActiveSkillCooldown>,
  now = Date.now(),
): ActiveSkillCooldown[] {
  for (const [id, cd] of map) {
    if (cooldownSecondsLeft(cd.until, now) <= 0) map.delete(id);
  }
  return [...map.values()].sort((a, b) => a.until - b.until);
}
