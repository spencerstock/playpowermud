/** One row from Powermud `ghealth` (group health table). */
export type GroupMemberVitals = { hp: number; hpMax: number; sp: number; spMax: number };

const ROW =
  /^\|\s*([A-Za-z][A-Za-z0-9\s'-]*?)\s+\|\s*(\d+)\s*\/\s*(\d+)\s*\|\s*(\d+)\s*\/\s*(\d+)\s*\|/gm;

function normName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Parse `ghealth` table rows from recent MUD output (plain text). */
export function parseGroupHealthTable(text: string): Map<string, GroupMemberVitals> {
  const out = new Map<string, GroupMemberVitals>();
  if (!text) return out;
  for (const m of text.matchAll(ROW)) {
    const name = normName(m[1]!);
    if (!name || name === "group member") continue;
    out.set(name, {
      hp: Number(m[2]),
      hpMax: Number(m[3]),
      sp: Number(m[4]),
      spMax: Number(m[5]),
    });
  }
  return out;
}

export function groupMemberVitals(text: string, member: string): GroupMemberVitals | null {
  const row = parseGroupHealthTable(text).get(normName(member));
  return row ?? null;
}

export function groupMemberHpPct(text: string, member: string): number | null {
  const v = groupMemberVitals(text, member);
  if (!v || !v.hpMax) return null;
  return (v.hp / v.hpMax) * 100;
}

export function groupMemberSpPct(text: string, member: string): number | null {
  const v = groupMemberVitals(text, member);
  if (!v || !v.spMax) return null;
  return (v.sp / v.spMax) * 100;
}
