import type { LootSeenStore } from "../client/lootSeenStore.js";

export type SkillsLootPanel = {
  setSkillsHtml: (htmlOrText: string) => void;
  refreshLoot: () => void;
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

/** Last skills/train snapshot + looted/seen items with optional wiki sell values. */
export function createSkillsLootPanel(opts: {
  mount: HTMLElement;
  lootStore: LootSeenStore;
}): SkillsLootPanel {
  const root = opts.mount;
  root.classList.add("skills-loot-root");
  root.innerHTML = "";

  const skillsHead = el("div", { class: "skills-loot-section-title" }, "Skills / training");
  const skillsBody = el("pre", { class: "skills-loot-skills" }, "Use skills or visit a trainer (cost / list).");
  const lootHead = el("div", { class: "skills-loot-section-title" }, "Looted / seen items");
  const lootList = el("div", { class: "skills-loot-list" });

  root.append(skillsHead, skillsBody, lootHead, lootList);

  function refreshLoot(): void {
    lootList.replaceChildren();
    const items = opts.lootStore.list();
    if (!items.length) {
      lootList.append(el("div", { class: "skills-loot-empty" }, "Loot or look at items to track them here."));
      return;
    }
    for (const it of items.slice(0, 80)) {
      const row = el("div", { class: "skills-loot-item" });
      const name = el("span", { class: "skills-loot-item-name" }, it.name);
      const metaBits: string[] = [];
      if (it.lootedCount) metaBits.push(`loot×${it.lootedCount}`);
      if (it.seenCount && !it.lootedCount) metaBits.push(`seen×${it.seenCount}`);
      if (it.worthless) metaBits.push("worthless");
      else if (it.sellPrice != null) metaBits.push(`${it.sellPrice}d`);
      if (it.magic) metaBits.push("magic");
      row.append(name, el("span", { class: "skills-loot-item-meta" }, metaBits.join(" · ")));
      lootList.append(row);
    }
  }

  refreshLoot();

  return {
    setSkillsHtml(htmlOrText: string) {
      skillsBody.textContent = htmlOrText;
    },
    refreshLoot,
    root,
  };
}
