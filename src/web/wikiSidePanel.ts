import { areaWikiPath, bestWikiMatch, searchWiki, type WikiSearchHit } from "./wikiLookup.js";
import { normalizeWikiPath, openWikiInNewTab } from "./wikiOpen.js";

export type WikiSidePanel = {
  open: (termOrUrl?: string) => void;
  lookup: (term: string) => void;
  setExpanded: (on: boolean) => void;
  toggle: () => void;
  root: HTMLElement;
  /** Optional: host wires notebook insert for quest pages. */
  onInsertQuest?: (quest: { title: string; steps: string[]; sourceWiki?: string }) => void;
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

async function extractWikiMain(url: string): Promise<{ title: string; html: string }> {
  const path = normalizeWikiPath(url);
  const res = await fetch(path.endsWith("/") ? path : path.includes(".") ? path : `${path}.html`);
  // Prefer extensionless; fall back to .html for local/static.
  let htmlText = "";
  if (res.ok) htmlText = await res.text();
  else {
    const res2 = await fetch(path.replace(/\/?$/, "") + ".html");
    if (!res2.ok) throw new Error(`Could not load ${path}`);
    htmlText = await res2.text();
  }
  const doc = new DOMParser().parseFromString(htmlText, "text/html");
  const main = doc.querySelector("#wiki-main") ?? doc.querySelector("main");
  const title = doc.querySelector("title")?.textContent?.replace(/\s*—.*$/, "").trim() || path;
  return { title, html: main?.innerHTML ?? "<p>No content.</p>" };
}

/** In-client wiki reader: search + article pane (same-origin HTML excerpt). */
export function createWikiSidePanel(opts: {
  mount: HTMLElement;
  onInsertQuest?: (quest: { title: string; steps: string[]; sourceWiki?: string }) => void;
}): WikiSidePanel {
  const root = opts.mount;
  root.classList.add("wiki-side-root");
  root.innerHTML = "";

  const bar = el("div", { class: "wiki-side-bar" });
  const title = el("div", { class: "wiki-side-title" }, "Wiki");
  const insertQuestBtn = el("button", {
    type: "button",
    class: "wiki-side-insert-quest",
    title: "Add checklist steps from this page to Notes",
    hidden: "",
  }, "+ Notes");
  const collapse = el("button", { type: "button", class: "wiki-side-collapse", title: "Collapse wiki panel" }, "×");
  const openTab = el("button", { type: "button", class: "wiki-side-open-tab", title: "Open in new tab" }, "↗");
  bar.append(title, insertQuestBtn, openTab, collapse);

  const searchRow = el("div", { class: "wiki-side-search-row" });
  const searchInput = el("input", {
    type: "search",
    class: "wiki-side-search",
    placeholder: "Search wiki…",
    autocomplete: "off",
    spellcheck: "false",
  }) as HTMLInputElement;
  const searchBtn = el("button", { type: "button", class: "wiki-side-search-btn" }, "Go");
  searchRow.append(searchInput, searchBtn);

  const results = el("div", { class: "wiki-side-results", role: "listbox", hidden: "" });
  const article = el("div", { class: "wiki-side-article" });
  const status = el("div", { class: "wiki-side-status" }, "Select text in the terminal or type /wiki <term>.");
  article.append(status);

  root.append(bar, searchRow, results, article);

  let expanded = false;
  let currentUrl: string | null = null;

  function setExpanded(on: boolean): void {
    expanded = on;
    root.hidden = !on;
    root.classList.toggle("is-open", on);
  }

  function renderHits(hits: WikiSearchHit[]): void {
    results.replaceChildren();
    if (!hits.length) {
      results.hidden = true;
      return;
    }
    results.hidden = false;
    for (const hit of hits) {
      const btn = el("button", { type: "button", class: "wiki-side-hit", role: "option" });
      btn.append(el("div", { class: "wiki-side-hit-title" }, hit.title));
      if (hit.snippet) btn.append(el("div", { class: "wiki-side-hit-snip" }, hit.snippet));
      btn.addEventListener("click", () => void showUrl(hit.url));
      results.append(btn);
    }
  }

  async function showUrl(url: string): Promise<void> {
    currentUrl = normalizeWikiPath(url);
    status.textContent = "Loading…";
    article.replaceChildren(status);
    insertQuestBtn.hidden = true;
    try {
      const page = await extractWikiMain(currentUrl);
      title.textContent = page.title;
      article.innerHTML = page.html;
      // Rewrite relative wiki links to stay in-panel when possible.
      for (const a of article.querySelectorAll("a[href]")) {
        const href = a.getAttribute("href") || "";
        if (href.startsWith("/wiki")) {
          a.addEventListener("click", (e) => {
            e.preventDefault();
            void showUrl(href);
          });
        }
      }
      const isQuest = /\/quests\//.test(currentUrl);
      insertQuestBtn.hidden = !(isQuest && opts.onInsertQuest);
      insertQuestBtn.onclick = () => {
        if (!opts.onInsertQuest || !currentUrl) return;
        const steps = [...article.querySelectorAll("li")]
          .map((li) => (li.textContent || "").replace(/\s+/g, " ").trim())
          .filter((t) => t.length > 2 && t.length < 200)
          .slice(0, 40);
        opts.onInsertQuest({
          title: page.title,
          steps: steps.length ? steps : [`Read ${page.title}`],
          sourceWiki: currentUrl,
        });
      };
    } catch (err) {
      status.textContent = err instanceof Error ? err.message : String(err);
      article.replaceChildren(status);
    }
  }

  async function lookup(term: string): Promise<void> {
    const q = term.trim();
    setExpanded(true);
    searchInput.value = q;
    if (!q) return;
    const area = areaWikiPath(q);
    if (area) {
      await showUrl(area);
      return;
    }
    status.textContent = "Searching…";
    article.replaceChildren(status);
    try {
      const hits = await searchWiki(q, 10);
      renderHits(hits);
      const best = hits[0] ?? (await bestWikiMatch(q));
      if (best) await showUrl(best.url);
      else {
        status.textContent = `No wiki entry for “${q}”.`;
        article.replaceChildren(status);
      }
    } catch (err) {
      status.textContent = err instanceof Error ? err.message : String(err);
      article.replaceChildren(status);
    }
  }

  function open(termOrUrl?: string): void {
    setExpanded(true);
    if (!termOrUrl) return;
    if (termOrUrl.startsWith("/wiki")) void showUrl(termOrUrl);
    else void lookup(termOrUrl);
  }

  searchBtn.addEventListener("click", () => void lookup(searchInput.value));
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void lookup(searchInput.value);
    }
  });
  collapse.addEventListener("click", () => setExpanded(false));
  openTab.addEventListener("click", () => openWikiInNewTab(currentUrl ?? "/wiki/"));

  setExpanded(false);
  return {
    open,
    lookup: (term) => void lookup(term),
    setExpanded,
    toggle: () => setExpanded(!expanded),
    root,
    onInsertQuest: opts.onInsertQuest,
  };
}
