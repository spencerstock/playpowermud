import assert from "node:assert/strict";
import test from "node:test";
import { commandBufferLines, insertMultilineText } from "./commandBuffer.js";

test("commandBufferLines splits and drops blanks", () => {
  assert.deepEqual(commandBufferLines("look"), ["look"]);
  assert.deepEqual(commandBufferLines("look\n\nscore\n"), ["look", "score"]);
  assert.deepEqual(commandBufferLines("a  \n  \nb"), ["a", "b"]);
});

test("insertMultilineText keeps newlines when allowed", () => {
  const editor = {
    text: "",
    cursor: 0,
    insertChar(ch: string) {
      this.text = this.text.slice(0, this.cursor) + ch + this.text.slice(this.cursor);
      this.cursor += 1;
    },
  };
  insertMultilineText(editor, "a\nb", true);
  assert.equal(editor.text, "a\nb");
  editor.text = "";
  editor.cursor = 0;
  insertMultilineText(editor, "a\nb", false);
  assert.equal(editor.text, "ab");
});
