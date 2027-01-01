import assert from "node:assert/strict";
import { test } from "node:test";
import { areaWikiPath, searchWikiIndex, setWikiIndexForTests } from "./wikiLookup.js";

test("searchWikiIndex ranks title hits", () => {
  setWikiIndexForTests([
    { url: "/wiki/world/areas.html", title: "Areas & towns", headings: ["Elinost"], text: "Newbie Arena near Pete" },
    { url: "/wiki/quests/hollowmere.html", title: "Hollowmere siege", text: "quest walkthrough" },
  ]);
  const hits = searchWikiIndex(
    [
      { url: "/wiki/world/areas.html", title: "Areas & towns", headings: ["Elinost"], text: "Newbie Arena near Pete" },
      { url: "/wiki/quests/hollowmere.html", title: "Hollowmere siege", text: "quest walkthrough" },
    ],
    "hollowmere",
    5,
  );
  assert.equal(hits[0]?.title, "Hollowmere siege");
});

test("areaWikiPath maps known areas", () => {
  assert.equal(areaWikiPath("newbie-arena"), "/wiki/world/areas");
  assert.equal(areaWikiPath("Underdark depths"), "/wiki/world/underdark");
  assert.equal(areaWikiPath("unknown-zone-xyz"), null);
});
