/** Track experience gained this connection / character session (never sends commands). */

export type SessionXpState = {
  baseline: number | null;
  current: number | null;
  startedAt: number | null;
  character: string | null;
};

export function createSessionXpState(): SessionXpState {
  return { baseline: null, current: null, startedAt: null, character: null };
}

export function resetSessionXp(state: SessionXpState): void {
  state.baseline = null;
  state.current = null;
  state.startedAt = null;
  state.character = null;
}

/**
 * Feed a known total experience value from prompt/score.
 * First reading for a character becomes the baseline; character change resets.
 */
export function noteSessionXp(
  state: SessionXpState,
  exp: number | null | undefined,
  opts?: { character?: string | null; now?: number },
): void {
  if (exp == null || !Number.isFinite(exp)) return;
  const who = opts?.character?.trim() || null;
  if (who && state.character && who.toLowerCase() !== state.character.toLowerCase()) {
    resetSessionXp(state);
  }
  if (who) state.character = who;
  state.current = Math.max(0, Math.floor(exp));
  if (state.baseline == null) {
    state.baseline = state.current;
    state.startedAt = opts?.now ?? Date.now();
  }
}

export function sessionXpGained(state: SessionXpState): number | null {
  if (state.baseline == null || state.current == null) return null;
  return Math.max(0, state.current - state.baseline);
}

/** Rough XP/hour from elapsed session time; null until at least a minute has passed. */
export function sessionXpPerHour(state: SessionXpState, now = Date.now()): number | null {
  const gained = sessionXpGained(state);
  if (gained == null || state.startedAt == null) return null;
  const hours = (now - state.startedAt) / 3_600_000;
  if (hours < 1 / 60) return null;
  return Math.round(gained / hours);
}

const EXP_GAIN_AMOUNT = /You (?:gain|receive)\s+(\d+)\s+(?:ex\s+)?experience/i;
const ANSI = /\x1b\[[0-9;]*m/g;

/** Best-effort parse of "You gain N experience" lines (adds to current if baseline set). */
export function noteSessionXpGainLine(state: SessionXpState, text: string): number | null {
  const plain = text.replace(ANSI, "");
  let total = 0;
  for (const line of plain.split(/\r?\n/)) {
    const m = EXP_GAIN_AMOUNT.exec(line);
    if (!m) continue;
    total += Number(m[1]);
  }
  if (!total || state.current == null) return total || null;
  state.current += total;
  return total;
}
