import type { WorldGraphDocument } from "../mapper/types.js";

export const STARTER_MAP_URL = "/data/starter/newbie-arena.json";
export const STARTER_MAP_LABEL = "Newbie Arena (beginner area)";

/** Validate a starter graph: versioned WorldGraphDocument. */
export function isStarterGraphDoc(value: unknown): value is WorldGraphDocument {
  if (!value || typeof value !== "object") return false;
  const doc = value as WorldGraphDocument;
  return doc.version === 1 && !!doc.rooms && typeof doc.rooms === "object";
}

/**
 * Strip anything a public starter should not reveal: hidden/special/teleport links,
 * visit history, contents, player notes/tags/danger, waypoints.
 */
export function sanitizeStarterGraph(doc: WorldGraphDocument): WorldGraphDocument {
  const rooms: WorldGraphDocument["rooms"] = {};
  for (const [id, r] of Object.entries(doc.rooms)) {
    const links: typeof r.links = {};
    for (const [cmd, l] of Object.entries(r.links ?? {})) {
      if (!l || l.hidden || l.kind === "special" || l.kind === "teleport") continue;
      if (!l.to || !doc.rooms[l.to]) continue;
      links[cmd] = {
        to: l.to,
        kind: l.kind,
        confirmed: true,
        uses: 0,
      };
    }
    rooms[id] = {
      id,
      ...(r.title ? { title: r.title } : {}),
      descKeys: [],
      exits: (r.exits ?? []).filter((e) => links[e]),
      links,
      pos: r.pos,
      ...(r.area ? { area: r.area } : {}),
      dark: !!r.dark,
      contents: {},
      tags: [],
      notes: [],
      meta: {},
      visits: 0,
      firstSeenAt: r.firstSeenAt || "1970-01-01T00:00:00.000Z",
      lastSeenAt: r.lastSeenAt || "1970-01-01T00:00:00.000Z",
    };
  }
  return {
    version: 1,
    mud: doc.mud || "powermud",
    updatedAt: new Date().toISOString(),
    nextRoom: doc.nextRoom,
    nextPlane: doc.nextPlane,
    rooms,
    planes: { ...doc.planes },
    areas: { ...doc.areas },
    waypoints: {},
    redirects: {},
  };
}

export async function fetchStarterMap(url = STARTER_MAP_URL): Promise<WorldGraphDocument> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Starter map not available (${res.status})`);
  const json: unknown = await res.json();
  if (!isStarterGraphDoc(json)) throw new Error("Starter map file is not a valid world graph");
  return sanitizeStarterGraph(json);
}
