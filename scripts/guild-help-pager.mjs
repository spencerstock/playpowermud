/**
 * Powermud LPC `more` pager — matches mudwithme src/game/pager.ts.
 * Use `{enter}` (bare CRLF) between pages; `until: "time"` on hub send
 * because `more` does not emit the normal prompt until you `q`.
 */

export const PAGER_ENTER_SENTINEL = "{enter}";

export const MORE_PAUSE = /=+ More \(Line \d+ of \d+\)/;

/** @param {string} text */
export function isMorePaused(text) {
  return MORE_PAUSE.test(text);
}

/** @param {string} text */
export function isPagerEnterCommand(text) {
  const t = text.trim();
  return t === PAGER_ENTER_SENTINEL || t === "\\n" || t === "\n";
}