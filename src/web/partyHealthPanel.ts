import { parseGroupHealthTable, type GroupMemberVitals } from "../game/groupHealth.js";

export type PartyHealthPanel = {
  updateFromText: (text: string) => void;
  setMembers: (members: Map<string, GroupMemberVitals> | Record<string, GroupMemberVitals>) => void;
  clear: () => void;
  root: HTMLElement;
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

function pct(n: number, max: number): number {
  if (!max) return 0;
  return Math.max(0, Math.min(100, Math.round((n / max) * 100)));
}

function bar(kind: "hp" | "sp", cur: number, max: number): HTMLElement {
  const wrap = el("div", { class: `party-health-bar party-health-bar-${kind}` });
  const fill = el("div", { class: "party-health-bar-fill" });
  fill.style.width = `${pct(cur, max)}%`;
  wrap.append(fill);
  wrap.title = `${cur}/${max}`;
  return wrap;
}

/** Compact party list from Powermud `ghealth` table output. */
export function createPartyHealthPanel(opts: { mount: HTMLElement }): PartyHealthPanel {
  const root = opts.mount;
  root.classList.add("party-health-root");
  root.innerHTML = "";
  const head = el("div", { class: "party-health-head" }, "Party");
  const list = el("div", { class: "party-health-list" });
  const empty = el("div", { class: "party-health-empty" }, "Run ghealth to show party vitals.");
  root.append(head, list, empty);

  function render(members: Map<string, GroupMemberVitals>): void {
    list.replaceChildren();
    empty.hidden = members.size > 0;
    for (const [name, v] of members) {
      const row = el("div", { class: "party-health-row" });
      const label = el("div", { class: "party-health-name" }, name);
      const meters = el("div", { class: "party-health-meters" });
      meters.append(bar("hp", v.hp, v.hpMax), bar("sp", v.sp, v.spMax));
      const nums = el(
        "div",
        { class: "party-health-nums" },
        `HP ${v.hp}/${v.hpMax} · SP ${v.sp}/${v.spMax}`,
      );
      row.append(label, meters, nums);
      list.append(row);
    }
  }

  function setMembers(members: Map<string, GroupMemberVitals> | Record<string, GroupMemberVitals>): void {
    if (members instanceof Map) render(members);
    else render(new Map(Object.entries(members)));
  }

  return {
    updateFromText(text: string) {
      const parsed = parseGroupHealthTable(text);
      if (parsed.size) setMembers(parsed);
    },
    setMembers,
    clear() {
      render(new Map());
    },
    root,
  };
}
