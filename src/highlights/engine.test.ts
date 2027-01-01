import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyHighlights,
  compileHighlightRule,
  compileHighlights,
  stripAnsiWithMap,
} from "./engine.js";
import type { HighlightRuleInput } from "./engine.js";

describe("stripAnsiWithMap", () => {
  it("maps plain indices through SGR sequences", () => {
    const text = "\x1b[31mred\x1b[0m ok";
    const { plain, toOriginal } = stripAnsiWithMap(text);
    assert.equal(plain, "red ok");
    assert.equal(text[toOriginal[0]!], "r");
  });
});

describe("compileHighlightRule", () => {
  it("maps Mudlet (?i) prefix to RegExp i flag", () => {
    const re = compileHighlightRule("(?i).*EXPLODES.*");
    assert.match("The ship EXPLODES!", re);
  });
});

describe("applyHighlights", () => {
  it("wraps matched plain text with ANSI color codes", () => {
    const rules: HighlightRuleInput[] = [
      {
        regexSource: "(?i).*EXPLODES.*",
        active: true,
        style: { fg: "#fce94f", bold: true },
      },
    ];
    const compiled = compileHighlights(rules);
    const out = applyHighlights("The ship EXPLODES!", compiled);
    assert.match(out, /\x1b\[/);
    assert.match(out, /EXPLODES/);
  });

  it("returns original text when rules exist but nothing matches", () => {
    const rules: HighlightRuleInput[] = [
      {
        regexSource: "(?i).*EXPLODES.*",
        active: true,
        style: { fg: "#fce94f" },
      },
    ];
    const compiled = compileHighlights(rules);
    const text = "You say in common : hello  \r";
    assert.equal(applyHighlights(text, compiled), text);
  });

  it("keeps trailing eset reset after the last plain character", () => {
    const rules: HighlightRuleInput[] = [
      {
        regexSource: "hello",
        active: true,
        style: { fg: "#fce94f" },
      },
    ];
    const compiled = compileHighlights(rules);
    const mud = "\x1b[34mhello\x1b[0m";
    assert.equal(applyHighlights(mud, compiled), mud.replace("hello", "\x1b[38;2;252;233;79mhello\x1b[39m"));
    assert.match(applyHighlights(mud, compiled), /\x1b\[0m$/);
  });

  it("preserves eset/MUD channel color when a highlight matches mid-line", () => {
    const rules: HighlightRuleInput[] = [
      {
        regexSource: "(?i)tells you",
        active: true,
        style: { fg: "#fce94f", bold: true },
      },
    ];
    const compiled = compileHighlights(rules);
    const mud = "\x1b[1;34mBob tells you: hello there\x1b[0m";
    const out = applyHighlights(mud, compiled);
    assert.match(out, /^\x1b\[1;34mBob /);
    assert.match(out, /tells you/);
    assert.match(out, /\x1b\[1;34m: hello there/);
    assert.doesNotMatch(out, /\x1b\[0m: hello/);
  });
});

describe("leading .* fast path", () => {
  const style = { fg: "#ff0000" };
  const rule = (regexSource: string): HighlightRuleInput => ({ regexSource, active: true, style });

  it("engages only where the line-start rewrite is exact", () => {
    const scanOf = (src: string) => compileHighlights([rule(src)])[0]!.scan;
    assert.ok(scanOf("(?i).*EXPLODES.*"));
    assert.ok(scanOf(".*(foo|bar).*"));
    assert.equal(scanOf(".*foo|bar"), undefined);
    assert.equal(scanOf("(?s).*foo.*"), undefined);
    assert.equal(scanOf(".*"), undefined);
    assert.equal(scanOf("foo.*"), undefined);
  });

  it("matches what the plain global scan produces", () => {
    const sources = [
      "(?i).*foo.*",
      ".*?foo.*",
      ".*(foo|bar).*",
      ".*\\bfoo\\b",
      ".*(?<=a)foo.*",
      ".*foo\\nbar.*",
      ".*fo[o|]x.*",
      ".*o",
    ];
    const texts = [
      "a foo b\r\nbar foo\n",
      "xx\rfoo foo foofoo",
      "\x1b[31mred foo\x1b[0m bar\r\n\x1b[1mfoo|x\x1b[0m",
      "foo\nbar\nafoo bfoo",
      "o\no\n\n",
    ];
    for (const src of sources) {
      const fast = compileHighlights([rule(src)]);
      const slow = fast.map(({ scan: _scan, ...rest }) => rest);
      for (const text of texts) {
        assert.equal(applyHighlights(text, fast), applyHighlights(text, slow), `${src} on ${JSON.stringify(text)}`);
      }
    }
  });
});
