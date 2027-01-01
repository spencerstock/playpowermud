import type { CommsEntry } from "../game/commsLogIngest.js";
import { createChatPanel } from "./chatPanel.js";

export type SidePanelTab = "comms" | "wiki" | "party" | "notes" | "skills";

export type SidePanel = {
  syncComms: (entries: CommsEntry[]) => void;
  appendCommsEntry: (entry: CommsEntry, notify?: boolean) => void;
  updateCommsEntry: (entry: CommsEntry) => void;
  setExpanded: (on: boolean) => void;
  toggleExpanded: () => void;
  setTab: (tab: SidePanelTab) => void;
  mounts: Record<SidePanelTab, HTMLElement>;
};

const EXPANDED_LS = "playpowermud-side-panel-expanded";
const TAB_LS = "playpowermud-side-panel-tab";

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

function readExpanded(): boolean {
  const stored = localStorage.getItem(EXPANDED_LS);
  if (stored != null) return stored !== "0";
  return false;
}

function readTab(): SidePanelTab {
  const v = localStorage.getItem(TAB_LS);
  if (v === "wiki" || v === "party" || v === "notes" || v === "skills" || v === "comms") return v;
  return "comms";
}

const TAB_LABELS: { id: SidePanelTab; label: string }[] = [
  { id: "comms", label: "Comms" },
  { id: "wiki", label: "Wiki" },
  { id: "party", label: "Party" },
  { id: "notes", label: "Notes" },
  { id: "skills", label: "Skills" },
];

/** Side panel: comms plus wiki / party / notes / skills tabs. */
export function createSidePanel(opts: { mount: HTMLElement; onCommsClear?: () => void }): SidePanel {
  const root = opts.mount;
  root.classList.add("side-panel-root");
  root.innerHTML = "";

  const bar = el("div", { class: "side-panel-bar" });
  const tabs = el("div", { class: "side-panel-tabs", role: "tablist" });
  const tabButtons = new Map<SidePanelTab, HTMLButtonElement>();
  for (const t of TAB_LABELS) {
    const btn = el(
      "button",
      {
        type: "button",
        class: "side-panel-tab",
        role: "tab",
        "aria-selected": "false",
        "data-tab": t.id,
      },
      t.label,
    );
    tabButtons.set(t.id, btn);
    tabs.append(btn);
  }

  const collapseBtn = el("button", {
    type: "button",
    class: "side-panel-collapse",
    title: "Collapse side panel (Option+C)",
  }, "◂");

  const clearBtn = el("button", {
    type: "button",
    class: "side-panel-clear",
    title: "Clear comms log",
  }, "Clear");
  bar.append(collapseBtn, tabs, clearBtn);

  const body = el("div", { class: "side-panel-body" });
  const mounts = {} as Record<SidePanelTab, HTMLElement>;
  for (const t of TAB_LABELS) {
    const pane = el("div", { class: "side-panel-pane", "data-pane": t.id, hidden: "" });
    mounts[t.id] = pane;
    body.append(pane);
  }
  root.append(bar, body);

  let expanded = readExpanded();
  let activeTab: SidePanelTab = readTab();

  function setTab(tab: SidePanelTab): void {
    activeTab = tab;
    localStorage.setItem(TAB_LS, tab);
    for (const [id, btn] of tabButtons) {
      const on = id === tab;
      btn.classList.toggle("side-panel-tab-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      mounts[id].hidden = !on;
    }
    clearBtn.hidden = tab !== "comms";
  }

  function setExpanded(on: boolean): void {
    expanded = on;
    root.classList.toggle("side-panel-collapsed", !on);
    root.setAttribute("aria-expanded", on ? "true" : "false");
    body.hidden = !on;
    collapseBtn.textContent = on ? "◂" : "▸";
    collapseBtn.title = on ? "Collapse side panel (Option+C)" : "Expand side panel (Option+C)";
    localStorage.setItem(EXPANDED_LS, on ? "1" : "0");
  }

  const chat = createChatPanel({
    mount: mounts.comms,
    embedded: true,
    onNewEntry: () => {
      if (!expanded) setExpanded(true);
      setTab("comms");
    },
  });

  for (const [id, btn] of tabButtons) {
    btn.addEventListener("click", () => {
      setTab(id);
      if (!expanded) setExpanded(true);
    });
  }
  collapseBtn.addEventListener("click", () => setExpanded(!expanded));
  clearBtn.addEventListener("click", () => opts.onCommsClear?.());

  setTab(activeTab);
  setExpanded(expanded);

  return {
    syncComms(entries) {
      chat.replaceEntries(entries);
    },
    appendCommsEntry(entry, notify = true) {
      chat.appendEntry(entry, notify);
    },
    updateCommsEntry(entry) {
      chat.updateEntry(entry);
    },
    setExpanded,
    toggleExpanded() {
      setExpanded(!expanded);
    },
    setTab,
    mounts,
  };
}
