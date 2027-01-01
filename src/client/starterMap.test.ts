import assert from "node:assert/strict";
import { test } from "node:test";
import { isStarterGraphDoc, sanitizeStarterGraph } from "./starterMap.js";
import type { WorldGraphDocument } from "../mapper/types.js";

function sampleDoc(): WorldGraphDocument {
  return {
    version: 1,
    mud: "powermud",
    updatedAt: "2020-01-01T00:00:00.000Z",
    nextRoom: 3,
    nextPlane: 1,
    rooms: {
      r1: {
        id: "r1",
        exits: ["n", "pull lever"],
        descKeys: [],
        links: {
          n: { to: "r2", kind: "dir", confirmed: true, uses: 9 },
          "pull lever": { to: "r2", kind: "special", confirmed: true, uses: 1, hidden: true },
        },
        pos: { plane: "p1", x: 0, y: 0, z: 0 },
        contents: { a: { name: "apple", kind: "item", lastCount: 1, seenCount: 3, lastSeenAt: "x" } },
        tags: ["pk"],
        notes: ["secret"],
        meta: {},
        danger: 5,
        visits: 99,
        firstSeenAt: "x",
        lastSeenAt: "x",
      },
      r2: {
        id: "r2",
        exits: ["s"],
        descKeys: [],
        links: { s: { to: "r1", kind: "dir", confirmed: true, uses: 1 } },
        pos: { plane: "p1", x: 0, y: 1, z: 0 },
        contents: {},
        tags: [],
        notes: [],
        meta: {},
        visits: 1,
        firstSeenAt: "x",
        lastSeenAt: "x",
      },
    },
    planes: { p1: { id: "p1", kind: "surface", createdAt: "x" } },
    areas: {},
    waypoints: { camp: { roomId: "r1", setAt: "x" } },
  };
}

test("sanitizeStarterGraph drops secrets and player metadata", () => {
  const clean = sanitizeStarterGraph(sampleDoc());
  assert.ok(isStarterGraphDoc(clean));
  assert.deepEqual(Object.keys(clean.rooms.r1!.links), ["n"]);
  assert.equal(clean.rooms.r1!.danger, undefined);
  assert.deepEqual(clean.rooms.r1!.tags, []);
  assert.deepEqual(clean.rooms.r1!.notes, []);
  assert.deepEqual(clean.rooms.r1!.contents, {});
  assert.equal(clean.rooms.r1!.visits, 0);
  assert.deepEqual(clean.waypoints, {});
});
