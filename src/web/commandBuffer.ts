/**
 * Split a multi-line command buffer into sendable lines.
 * Trailing spaces are trimmed per line; blank lines are dropped.
 */
export function commandBufferLines(text: string): string[] {
  if (!text.includes("\n")) return [text];
  return text
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/g, ""))
    .filter((l) => l.trim().length > 0);
}

/** Insert text that may contain newlines into a line editor (multiline mode). */
export function insertMultilineText(
  editor: { text: string; cursor: number; insertChar: (ch: string) => void },
  text: string,
  allowNewlines: boolean,
): void {
  for (const ch of text) {
    if (ch === "\n" || ch === "\r") {
      if (!allowNewlines) continue;
      if (ch === "\r") continue;
      // Directly splice newline — TelnetLineEditor.insertChar rejects controls by default.
      editor.text = editor.text.slice(0, editor.cursor) + "\n" + editor.text.slice(editor.cursor);
      editor.cursor += 1;
      continue;
    }
    if (ch >= " ") editor.insertChar(ch);
  }
}
