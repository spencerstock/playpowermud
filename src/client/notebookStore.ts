export type NotebookQuestStep = { text: string; done: boolean };

export type NotebookQuest = {
  id: string;
  title: string;
  steps: NotebookQuestStep[];
  sourceWiki?: string;
};

export type NotebookDoc = {
  notes: string;
  quests: NotebookQuest[];
};

const LS_PREFIX = "playpowermud-notebook:";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function storageRef(s?: StorageLike): StorageLike | null {
  if (s) return s;
  return typeof localStorage === "undefined" ? null : localStorage;
}

function charKey(character: string | null | undefined): string {
  const raw = (character ?? "").trim();
  if (!raw) return "_session";
  return raw.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 64) || "_session";
}

export function notebookKey(character: string | null | undefined): string {
  return LS_PREFIX + charKey(character);
}

export function emptyNotebook(): NotebookDoc {
  return { notes: "", quests: [] };
}

export function loadNotebook(character: string | null | undefined, s?: StorageLike): NotebookDoc {
  const storage = storageRef(s);
  if (!storage) return emptyNotebook();
  try {
    const raw = storage.getItem(notebookKey(character));
    if (!raw) return emptyNotebook();
    const v = JSON.parse(raw) as NotebookDoc;
    return {
      notes: typeof v.notes === "string" ? v.notes : "",
      quests: Array.isArray(v.quests) ? v.quests : [],
    };
  } catch {
    return emptyNotebook();
  }
}

export function saveNotebook(character: string | null | undefined, doc: NotebookDoc, s?: StorageLike): void {
  const storage = storageRef(s);
  if (!storage) return;
  storage.setItem(notebookKey(character), JSON.stringify(doc));
}

export function newQuestId(): string {
  return `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
