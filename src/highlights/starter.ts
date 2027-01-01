import { parseLinkHighlightStyle, type HighlightStyle } from "./style.js";
import type { HighlightRuleInput } from "./engine.js";

export type HighlightRuleDef = {
  id: string;
  /** Human label in the settings UI. */
  label: string;
  category: "player" | "loot" | "danger" | "custom";
  regexSource: string;
  style: HighlightStyle;
  /** Starter rules ship enabled; user can turn them off. */
  active: boolean;
  /** Built-in starter vs user-added. */
  builtin?: boolean;
};

function rule(
  id: string,
  label: string,
  category: HighlightRuleDef["category"],
  regexSource: string,
  styleSpec: string,
  active = true,
): HighlightRuleDef {
  return {
    id,
    label,
    category,
    regexSource,
    style: parseLinkHighlightStyle(styleSpec),
    active,
    builtin: true,
  };
}

/**
 * Display-only PowerMUD starter highlights (never send commands).
 * Patterns are guessed from live PowerMUD text and mudwithme highlight samples.
 */
export function powerMudStarterHighlights(): HighlightRuleDef[] {
  return [
    rule("danger-die", "You die", "danger", "(?i)^You die\\b", "bold red"),
    rule("danger-ghost", "You are a ghost", "danger", "(?i)^You are a ghost\\b", "bold red"),
    rule("danger-last-stoneskin", "Last stoneskin gone", "danger", "(?i)You just lost your LAST stoneskin", "bold red"),
    rule("danger-one-stoneskin", "One stoneskin left", "danger", "(?i)You only have One stoneskin remaining", "bold yellow"),
    rule("danger-images-vanish", "Images vanish", "danger", "(?i)Your false images vanish", "bold red"),
    rule("danger-one-image", "One image left", "danger", "(?i)You only have One mirror image left", "bold yellow"),
    rule("danger-low-images", "1–2 images left", "danger", "(?i)You have [12] images left", "bold yellow"),
    rule(
      "danger-low-hp-bar",
      "Low HP combat bar (<25%)",
      "danger",
      "(?i)\\[\\s*HP\\s*:\\s*(?:[1-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9])\\((?:1[0-9]{3}|[2-9][0-9]{3}|[1-9][0-9]{4,})\\)",
      "bold red underline",
    ),
    rule("loot-you-get", "You get …", "loot", "(?i)^You get\\b", "bold green"),
    rule("loot-you-take", "You take …", "loot", "(?i)^You take\\b", "bold green"),
    rule("loot-corpse", "From the corpse of …", "loot", "(?i)^From the corpse of\\b", "bold cyan"),
    rule("loot-coins", "Coins / drakaan", "loot", "(?i)\\b(?:drakaan|coins?)\\b", "bold yellow"),
    rule("player-tells-you", "tells you", "player", "(?i)\\btells you\\b", "bold cyan"),
    rule("player-shouts", "shouts", "player", "(?i)\\bshouts\\b", "bold magenta"),
  ];
}

export function toHighlightRuleInputs(rules: HighlightRuleDef[]): HighlightRuleInput[] {
  return rules.filter((r) => r.active).map((r) => ({ regexSource: r.regexSource, active: true, style: r.style }));
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Dynamic player-name highlights (display only). */
export function playerNameHighlightRules(names: Iterable<string>, styleSpec = "bold cyan"): HighlightRuleDef[] {
  const style = parseLinkHighlightStyle(styleSpec);
  const out: HighlightRuleDef[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (!name || name.length < 2 || /^you$/i.test(name)) continue;
    const id = `player-name-${name.toLowerCase()}`;
    out.push({
      id,
      label: name,
      category: "player",
      regexSource: `\\b${escapeRegExp(name)}\\b`,
      style,
      active: true,
      builtin: true,
    });
  }
  return out;
}
