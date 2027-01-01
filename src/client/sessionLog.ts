import { stripAnsi } from "../session/scrollback.js";
import { readBoolPref, writeBoolPref } from "./prefs.js";

export const SESSION_LOG_ENABLED_LS = "playpowermud-session-log";
export const SESSION_LOG_STORE = "chunks";
const META_STORE = "meta";
/** Separate DB so we do not bump the shared `playpowermud` kv/map schema. */
const DB_NAME = "playpowermud-session-logs";
const DB_VERSION = 1;

export type SessionLogMeta = {
  id: string;
  startedAt: number;
  endedAt?: number;
  character?: string | null;
  bytes: number;
  lineCount: number;
};

export type SessionLogChunk = {
  id?: number;
  sessionId: string;
  at: number;
  text: string;
};

function openLogDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SESSION_LOG_STORE)) {
        const store = db.createObjectStore(SESSION_LOG_STORE, { keyPath: "id", autoIncrement: true });
        store.createIndex("bySession", "sessionId", { unique: false });
        store.createIndex("bySessionAt", ["sessionId", "at"], { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function sessionLogEnabled(): boolean {
  return readBoolPref(SESSION_LOG_ENABLED_LS, false);
}

export function setSessionLogEnabled(on: boolean): void {
  writeBoolPref(SESSION_LOG_ENABLED_LS, on);
}

/** Never persist masked password input — callers must skip secret echoes. */
export function redactPasswords(text: string): string {
  return text
    .replace(/^(Password\s*:).*$/gim, "$1 ********")
    .replace(/(\bpassword\b\s*[:=]\s*)\S+/gi, "$1********");
}

export type SessionLogger = {
  append: (text: string, opts?: { secret?: boolean; at?: number }) => void;
  setCharacter: (name: string | null) => void;
  end: () => Promise<void>;
  sessionId: string;
};

export async function startSessionLogger(opts?: {
  character?: string | null;
  now?: () => number;
}): Promise<SessionLogger | null> {
  if (!sessionLogEnabled()) return null;
  const now = opts?.now ?? Date.now;
  const sessionId = `log-${now()}-${Math.random().toString(36).slice(2, 8)}`;
  const meta: SessionLogMeta = {
    id: sessionId,
    startedAt: now(),
    character: opts?.character ?? null,
    bytes: 0,
    lineCount: 0,
  };
  const db = await openLogDb();
  try {
    const tx = db.transaction(META_STORE, "readwrite");
    tx.objectStore(META_STORE).put(meta);
    await txDone(tx);
  } finally {
    db.close();
  }

  let queue: { at: number; text: string }[] = [];
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  async function flush(): Promise<void> {
    if (!queue.length) return;
    const batch = queue;
    queue = [];
    const db2 = await openLogDb();
    try {
      const tx = db2.transaction([SESSION_LOG_STORE, META_STORE], "readwrite");
      const store = tx.objectStore(SESSION_LOG_STORE);
      const metaStore = tx.objectStore(META_STORE);
      for (const item of batch) {
        store.add({ sessionId, at: item.at, text: item.text } satisfies SessionLogChunk);
        meta.bytes += item.text.length;
        meta.lineCount += item.text.split("\n").length - (item.text.endsWith("\n") ? 1 : 0);
      }
      metaStore.put(meta);
      await txDone(tx);
    } finally {
      db2.close();
    }
  }

  function scheduleFlush(): void {
    if (flushTimer != null) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      void flush();
    }, 400);
  }

  return {
    sessionId,
    append(text, appendOpts) {
      if (closed || !text) return;
      if (appendOpts?.secret) return;
      const cleaned = redactPasswords(stripAnsi(text));
      if (!cleaned) return;
      queue.push({ at: appendOpts?.at ?? now(), text: cleaned });
      scheduleFlush();
    },
    setCharacter(name) {
      meta.character = name;
    },
    async end() {
      closed = true;
      if (flushTimer) clearTimeout(flushTimer);
      flushTimer = null;
      await flush();
      meta.endedAt = now();
      const db3 = await openLogDb();
      try {
        const tx = db3.transaction(META_STORE, "readwrite");
        tx.objectStore(META_STORE).put(meta);
        await txDone(tx);
      } finally {
        db3.close();
      }
    },
  };
}

export async function listSessionLogs(): Promise<SessionLogMeta[]> {
  const db = await openLogDb();
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction(META_STORE, "readonly").objectStore(META_STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result as SessionLogMeta[]).slice();
        rows.sort((a, b) => b.startedAt - a.startedAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function searchSessionLog(sessionId: string, query: string, limit = 200): Promise<string[]> {
  const db = await openLogDb();
  try {
    const chunks: SessionLogChunk[] = await new Promise((resolve, reject) => {
      const idx = db.transaction(SESSION_LOG_STORE, "readonly").objectStore(SESSION_LOG_STORE).index("bySession");
      const req = idx.getAll(IDBKeyRange.only(sessionId));
      req.onsuccess = () => resolve(req.result as SessionLogChunk[]);
      req.onerror = () => reject(req.error);
    });
    chunks.sort((a, b) => a.at - b.at);
    const q = query.trim().toLowerCase();
    if (!q) {
      return chunks
        .map((c) => c.text)
        .join("")
        .split("\n")
        .filter(Boolean)
        .slice(-limit);
    }
    const hits: string[] = [];
    for (const c of chunks) {
      for (const line of c.text.split("\n")) {
        if (line.toLowerCase().includes(q)) {
          hits.push(line);
          if (hits.length >= limit) return hits;
        }
      }
    }
    return hits;
  } finally {
    db.close();
  }
}

export async function downloadSessionLog(sessionId: string): Promise<{ filename: string; text: string }> {
  const db = await openLogDb();
  try {
    const meta = await new Promise<SessionLogMeta | undefined>((resolve, reject) => {
      const req = db.transaction(META_STORE, "readonly").objectStore(META_STORE).get(sessionId);
      req.onsuccess = () => resolve(req.result as SessionLogMeta | undefined);
      req.onerror = () => reject(req.error);
    });
    const chunks: SessionLogChunk[] = await new Promise((resolve, reject) => {
      const idx = db.transaction(SESSION_LOG_STORE, "readonly").objectStore(SESSION_LOG_STORE).index("bySession");
      const req = idx.getAll(IDBKeyRange.only(sessionId));
      req.onsuccess = () => resolve(req.result as SessionLogChunk[]);
      req.onerror = () => reject(req.error);
    });
    chunks.sort((a, b) => a.at - b.at);
    const text = redactPasswords(chunks.map((c) => c.text).join(""));
    const day = new Date(meta?.startedAt ?? Date.now()).toISOString().slice(0, 10);
    const who = (meta?.character ?? "session").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 32) || "session";
    return { filename: `playpowermud-log-${who}-${day}.txt`, text };
  } finally {
    db.close();
  }
}

export async function deleteSessionLog(sessionId: string): Promise<void> {
  const db = await openLogDb();
  try {
    const tx = db.transaction([SESSION_LOG_STORE, META_STORE], "readwrite");
    const store = tx.objectStore(SESSION_LOG_STORE);
    const idx = store.index("bySession");
    const keys: IDBValidKey[] = await new Promise((resolve, reject) => {
      const req = idx.getAllKeys(IDBKeyRange.only(sessionId));
      req.onsuccess = () => resolve(req.result as IDBValidKey[]);
      req.onerror = () => reject(req.error);
    });
    for (const k of keys) store.delete(k);
    tx.objectStore(META_STORE).delete(sessionId);
    await txDone(tx);
  } finally {
    db.close();
  }
}
