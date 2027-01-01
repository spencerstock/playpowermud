import type { CommsEntry } from "../game/commsLogIngest.js";
import {
  entryMatchesCommsFilters,
  loadCommsFilters,
  replyTargetForEntry,
  saveCommsFilters,
  type CommsFilterKind,
  type CommsFilters,
} from "../client/commsFilters.js";
import { isGroupChannelName } from "../game/socialLines.js";

export type ChatEntry = CommsEntry;

export type ChatPanel = {
  replaceEntries: (entries: CommsEntry[]) => void;
  appendEntry: (entry: CommsEntry, notify?: boolean) => void;
  /** Replace a live row when a wrap continuation extends the same comms entry. */
  updateEntry: (entry: CommsEntry) => void;
  clear: () => void;
  getFilters: () => CommsFilters;
  setFilters: (next: CommsFilters) => void;
  unreadCount: () => number;
  clearUnread: () => void;
};

const CAP = 400;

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

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function kindLabel(entry: CommsEntry): string {
  if (entry.kind === "channel") {
    if (isGroupChannelName(entry.channel)) return "grp";
    return entry.channel?.slice(0, 4) || "chan";
  }
  if (entry.kind === "emote") return "emote";
  return entry.kind;
}

export function createChatPanel(opts: {
  mount: HTMLElement;
  embedded?: boolean;
  /** Fired when a comm line is appended (not on clear/re-render). */
  onNewEntry?: (entry: CommsEntry) => void;
  /** Click / tap a speaker to start a tell. */
  onReplyTo?: (name: string) => void;
  /** Unread count changed (panel collapsed / tab hidden). */
  onUnreadChange?: (count: number) => void;
  /** Whether new lines should bump the unread badge. */
  shouldCountUnread?: () => boolean;
}): ChatPanel {
  const root = opts.mount;
  const embedded = opts.embedded === true;
  root.classList.add(embedded ? "chat-panel-embedded" : "chat-panel-root");
  root.innerHTML = "";

  let filters = loadCommsFilters();
  let unread = 0;

  const filterBar = el("div", { class: "chat-filter-bar", role: "group", "aria-label": "Comms filters" });
  const filterDefs: { key: CommsFilterKind; label: string }[] = [
    { key: "tell", label: "Tell" },
    { key: "say", label: "Say" },
    { key: "shout", label: "Shout" },
    { key: "guild", label: "Guild" },
    { key: "group", label: "Group" },
    { key: "emote", label: "Emote" },
  ];
  const filterBtns = new Map<CommsFilterKind, HTMLButtonElement>();
  for (const def of filterDefs) {
    const btn = el("button", {
      type: "button",
      class: "chat-filter-btn",
      "data-filter": def.key,
      "aria-pressed": filters[def.key] ? "true" : "false",
    }, def.label);
    btn.classList.toggle("chat-filter-on", filters[def.key]);
    btn.addEventListener("click", () => {
      filters = { ...filters, [def.key]: !filters[def.key] };
      saveCommsFilters(filters);
      syncFilterButtons();
      renderList();
    });
    filterBtns.set(def.key, btn);
    filterBar.append(btn);
  }

  function syncFilterButtons(): void {
    for (const [key, btn] of filterBtns) {
      const on = filters[key];
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.classList.toggle("chat-filter-on", on);
    }
  }

  const list = el("div", { class: "chat-panel-list" });
  if (!embedded) {
    const bar = el("div", { class: "chat-panel-bar" });
    const title = el("div", { class: "chat-panel-title" }, "Comms");
    bar.append(title);
    root.append(bar, filterBar, list);
  } else {
    root.append(filterBar, list);
  }

  const entries: CommsEntry[] = [];

  /** Follow new lines until the user scrolls up. */
  let followTail = true;

  function isPinnedToBottom(): boolean {
    return list.scrollHeight - list.clientHeight - list.scrollTop <= 48;
  }

  function scrollToTail(): void {
    list.scrollTop = list.scrollHeight;
  }

  list.addEventListener(
    "scroll",
    () => {
      followTail = isPinnedToBottom();
    },
    { passive: true },
  );

  function sameEntry(a: CommsEntry, b: CommsEntry): boolean {
    return (
      a.at === b.at &&
      a.kind === b.kind &&
      a.speaker === b.speaker &&
      (a.target ?? "") === (b.target ?? "") &&
      (a.channel ?? "") === (b.channel ?? "")
    );
  }

  function speakerLabel(entry: CommsEntry): string {
    if (entry.kind === "tell" && entry.speaker === "You" && entry.target) {
      return `You → ${entry.target}`;
    }
    if (entry.kind === "channel" && entry.channel) {
      return `${entry.speaker}`;
    }
    return entry.speaker;
  }

  function setUnread(n: number): void {
    unread = Math.max(0, n);
    opts.onUnreadChange?.(unread);
  }

  function renderEntry(entry: CommsEntry): HTMLElement {
    const channelClass =
      entry.kind === "channel" ? (isGroupChannelName(entry.channel) ? "group" : "guild") : entry.kind;
    const row = el("div", { class: `chat-line chat-line-${channelClass}` });
    const time = el("time", { class: "chat-time", datetime: new Date(entry.at).toISOString() }, formatTime(entry.at));
    const kind = el("span", { class: "chat-kind", title: entry.channel ?? entry.kind }, kindLabel(entry));
    const who = el("button", {
      type: "button",
      class: "chat-who chat-who-btn",
      title: "Start a tell",
    }, speakerLabel(entry));
    who.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = replyTargetForEntry(entry);
      if (target) opts.onReplyTo?.(target);
    });
    const msg = el("span", { class: "chat-msg" }, entry.message || "—");
    row.append(time, kind, who, msg);
    row.addEventListener("click", () => {
      const target = replyTargetForEntry(entry);
      if (target) opts.onReplyTo?.(target);
    });
    return row;
  }

  function visibleEntries(): CommsEntry[] {
    return entries.filter((e) => entryMatchesCommsFilters(e, filters));
  }

  function renderList(): void {
    list.replaceChildren();
    for (const entry of visibleEntries()) {
      list.append(renderEntry(entry));
    }
    if (followTail) {
      scrollToTail();
      requestAnimationFrame(scrollToTail);
    }
  }

  function appendEntry(entry: CommsEntry, notify = true): void {
    entries.push(entry);
    if (entries.length > CAP) entries.splice(0, entries.length - CAP);
    if (entryMatchesCommsFilters(entry, filters)) {
      list.append(renderEntry(entry));
      while (list.childElementCount > CAP) list.firstElementChild?.remove();
      if (followTail) scrollToTail();
    }
    if (notify) {
      if (opts.shouldCountUnread?.()) setUnread(unread + 1);
      opts.onNewEntry?.(entry);
    }
  }

  return {
    replaceEntries(next) {
      entries.length = 0;
      for (const e of next.slice(-CAP)) entries.push(e);
      renderList();
    },
    appendEntry,
    updateEntry(entry) {
      let i = -1;
      for (let n = entries.length - 1; n >= 0; n--) {
        if (sameEntry(entries[n]!, entry)) {
          i = n;
          break;
        }
      }
      if (i < 0) {
        appendEntry(entry, false);
        return;
      }
      entries[i] = entry;
      renderList();
      if (followTail) scrollToTail();
    },
    clear() {
      entries.length = 0;
      list.replaceChildren();
      followTail = true;
      setUnread(0);
    },
    getFilters: () => ({ ...filters }),
    setFilters(next) {
      filters = { ...filters, ...next };
      saveCommsFilters(filters);
      syncFilterButtons();
      renderList();
    },
    unreadCount: () => unread,
    clearUnread() {
      setUnread(0);
    },
  };
}
