import {
  loadNotebook,
  newQuestId,
  saveNotebook,
  type NotebookDoc,
  type NotebookQuest,
} from "../client/notebookStore.js";

export type NotebookPanel = {
  reload: () => void;
  insertQuestFromWiki: (quest: { title: string; steps: string[]; sourceWiki?: string }) => void;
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

/** Per-character notes + quest checklist (browser localStorage). */
export function createNotebookPanel(opts: {
  mount: HTMLElement;
  getCharacter: () => string | null | undefined;
}): NotebookPanel {
  const root = opts.mount;
  root.classList.add("notebook-root");
  root.innerHTML = "";

  const notesLabel = el("label", { class: "notebook-label" }, "Notes");
  const notes = el("textarea", {
    class: "notebook-notes",
    rows: "6",
    placeholder: "Personal notes for this character…",
  }) as HTMLTextAreaElement;

  const questsHead = el("div", { class: "notebook-quests-head" });
  questsHead.append(el("span", { class: "notebook-label" }, "Quest checklist"));
  const addQuestBtn = el("button", { type: "button", class: "notebook-add-quest" }, "+ Quest");
  questsHead.append(addQuestBtn);
  const questsList = el("div", { class: "notebook-quests" });

  root.append(notesLabel, notes, questsHead, questsList);

  let doc: NotebookDoc = loadNotebook(opts.getCharacter());
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  function persist(): void {
    saveNotebook(opts.getCharacter(), doc);
  }

  function scheduleSave(): void {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      persist();
    }, 250);
  }

  function renderQuests(): void {
    questsList.replaceChildren();
    for (const quest of doc.quests) {
      const card = el("div", { class: "notebook-quest", "data-id": quest.id });
      const head = el("div", { class: "notebook-quest-head" });
      const title = el("input", {
        type: "text",
        class: "notebook-quest-title",
        value: quest.title,
      }) as HTMLInputElement;
      title.value = quest.title;
      const del = el("button", { type: "button", class: "notebook-quest-del", title: "Remove quest" }, "×");
      head.append(title, del);
      const steps = el("div", { class: "notebook-quest-steps" });
      quest.steps.forEach((step, idx) => {
        const row = el("label", { class: "notebook-step" });
        const cb = el("input", { type: "checkbox" }) as HTMLInputElement;
        cb.checked = step.done;
        const text = el("span", {}, step.text);
        cb.addEventListener("change", () => {
          quest.steps[idx]!.done = cb.checked;
          scheduleSave();
        });
        row.append(cb, text);
        steps.append(row);
      });
      const addStep = el("button", { type: "button", class: "notebook-add-step" }, "+ Step");
      addStep.addEventListener("click", () => {
        const text = prompt("Quest step text");
        if (!text?.trim()) return;
        quest.steps.push({ text: text.trim(), done: false });
        scheduleSave();
        renderQuests();
      });
      if (quest.sourceWiki) {
        card.append(el("div", { class: "notebook-quest-source" }, `From ${quest.sourceWiki}`));
      }
      title.addEventListener("change", () => {
        quest.title = title.value.trim() || quest.title;
        scheduleSave();
      });
      del.addEventListener("click", () => {
        doc.quests = doc.quests.filter((q) => q.id !== quest.id);
        scheduleSave();
        renderQuests();
      });
      card.append(head, steps, addStep);
      questsList.append(card);
    }
  }

  function reload(): void {
    doc = loadNotebook(opts.getCharacter());
    notes.value = doc.notes;
    renderQuests();
  }

  notes.addEventListener("input", () => {
    doc.notes = notes.value;
    scheduleSave();
  });
  addQuestBtn.addEventListener("click", () => {
    const title = prompt("Quest title");
    if (!title?.trim()) return;
    doc.quests.push({ id: newQuestId(), title: title.trim(), steps: [] });
    scheduleSave();
    renderQuests();
  });

  reload();

  return {
    reload,
    insertQuestFromWiki(quest) {
      const entry: NotebookQuest = {
        id: newQuestId(),
        title: quest.title,
        steps: quest.steps.map((text) => ({ text, done: false })),
        sourceWiki: quest.sourceWiki,
      };
      doc.quests.push(entry);
      scheduleSave();
      renderQuests();
    },
    root,
  };
}
