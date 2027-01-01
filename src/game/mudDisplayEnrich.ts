import { enrichSkillTrainTables, skillTrainOutputNeedsDebounce } from "./skillTrainTable.js";
import type { SkillTrainCostStore } from "./skillTrainCostStore.js";
import { enrichSkillsTables, skillsOutputNeedsDebounce } from "./skillsTable.js";

/** Coalesce paginated trainer `cost` and `skills` tables before ASCII reskin. */
export function mudDisplayOutputNeedsDebounce(text: string): boolean {
  return skillTrainOutputNeedsDebounce(text) || skillsOutputNeedsDebounce(text);
}

/** Remember trainer costs from raw MUD text (run once per output chunk). */
export function updateMudDisplayCosts(text: string, costStore: SkillTrainCostStore): void {
  if (!text) return;
  try {
    costStore.updateFromMudText(text);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[mud-display] skill train cost update failed: ${msg}`);
  }
}

/** Reskin `cost` and `skills` tables for viewers that opt in to formatted tables. */
export function paintMudDisplayTables(text: string, costStore: SkillTrainCostStore): string {
  if (!text) return text;
  return enrichSkillsTables(enrichSkillTrainTables(text), costStore);
}

/** Viewer paint path: remember trainer costs, reskin `cost` and `skills` output. */
export function enrichMudDisplay(text: string, costStore: SkillTrainCostStore): string {
  updateMudDisplayCosts(text, costStore);
  return paintMudDisplayTables(text, costStore);
}
