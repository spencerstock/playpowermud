/** Powermud trainer `list` / `cost` skill table (Loreman, Pete, …). */

export type SkillTrainRow = {
  name: string;
  currentExp: number;
  cost1: number;
  cost5: number;
  cost10: number;
  raw: string;
  /** Literal MUD text when current exp is not a plain integer (e.g. `MAX`). */
  currentExpText?: string;
  cost1Text?: string;
  cost5Text?: string;
  cost10Text?: string;
};

export type SkillTrainProgress = {
  /** 0–100 progress toward the next skill point at `cost1`. */
  pctToNextPoint: number;
  /** Skill points until the next rank (cost doubles). */
  pointsToRank: number;
};

export const TRAIN_TABLE_HEADER = /Cost to Train|Current Exp\.?\s*Points/i;
/** Loreman / Pete table rule lines: `=-=-=-=-=-…` or `========…` */
const TRAIN_TABLE_SEP = /^[-=]{10,}$/;
export const SKILL_TRAIN_ENRICHED_MARK = /toward next point/i;

/** Hold MUD output briefly so paginated trainer tables arrive in one paint pass. */
export function skillTrainOutputNeedsDebounce(text: string): boolean {
  return TRAIN_TABLE_HEADER.test(text);
}

function skillTrainRowsFollow(lines: string[], from: number): boolean {
  for (let j = from; j < lines.length; j++) {
    const t = lines[j]!.replace(/\r$/, "").trim();
    if (!t) continue;
    if (TRAIN_TABLE_SEP.test(t)) continue;
    if (isSkillTrainTableMetaLine(lines[j]!)) continue;
    return parseSkillTrainRow(lines[j]!) != null;
  }
  return false;
}

/** Loreman-style row; columns are aligned on 2+ spaces (cells may be `Skill Maximum`). */
const TRAIN_SKILL_NAME = /^[A-Za-z][A-Za-z0-9 '+-]*$/;

function parseTrainNumericCell(tok: string): { num: number; text?: string } {
  const text = tok.trim();
  if (/^\d+$/.test(text)) return { num: Number(text) };
  return { num: 0, text };
}

function splitSkillTrainDataCells(line: string): { name: string; cells: string[] } | null {
  const t = line.replace(/\r$/, "").trimEnd();
  const sep = t.search(/\s{2,}/);
  if (sep <= 0) return null;
  const name = t.slice(0, sep).trim();
  if (!TRAIN_SKILL_NAME.test(name)) return null;
  const cells = t
    .slice(sep)
    .trim()
    .split(/\s{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);
  if (cells.length < 4) return null;
  if (/^name of skill$/i.test(name)) return null;
  if (cells.some((c) => /^(?:current exp\.?|cost to train|points)$/i.test(c))) return null;
  return { name, cells };
}

/** Loreman sometimes inserts `---` between current exp and train costs (no 1-pt train yet). */
function trainCostCells(cells: string[]): string[] {
  const tail = cells.slice(1);
  if (tail.length >= 4 && /^---+$/.test(tail[0] ?? "")) {
    return tail.slice(1, 4);
  }
  return tail.slice(0, 3);
}

/** Progress bars need positive numeric costs and a numeric current exp. */
export function skillTrainRowHasProgress(row: SkillTrainRow): boolean {
  if (row.currentExpText) return false;
  return row.cost1 > 0 && row.cost10 > 0;
}

export function parseSkillTrainRow(line: string): SkillTrainRow | null {
  const t = line.replace(/\r$/, "").trimEnd();
  if (!t || SKILL_TRAIN_ENRICHED_MARK.test(t)) return null;
  const split = splitSkillTrainDataCells(line);
  if (!split) return null;
  const cur = parseTrainNumericCell(split.cells[0]!);
  const costs = trainCostCells(split.cells);
  if (costs.length < 3 || costs.some((c) => !c)) return null;
  const c1 = parseTrainNumericCell(costs[0]!);
  const c5 = parseTrainNumericCell(costs[1]!);
  const c10 = parseTrainNumericCell(costs[2]!);
  return {
    name: split.name,
    currentExp: cur.num,
    cost1: c1.num,
    cost5: c5.num,
    cost10: c10.num,
    raw: line.replace(/\r$/, ""),
    ...(cur.text ? { currentExpText: cur.text } : {}),
    ...(c1.text ? { cost1Text: c1.text } : {}),
    ...(c5.text ? { cost5Text: c5.text } : {}),
    ...(c10.text ? { cost10Text: c10.text } : {}),
  };
}

/**
 * Next rank doubles per-point cost. For the next 10 points, if `k` points remain before
 * the rank, cost10 = k·C + (10−k)·2C = (20−k)·C with C = cost1.
 */
export function skillTrainProgress(row: Pick<SkillTrainRow, "currentExp" | "cost1" | "cost10">): SkillTrainProgress {
  const { currentExp, cost1, cost10 } = row;
  if (cost1 <= 0) return { pctToNextPoint: 0, pointsToRank: 0 };
  const pctToNextPoint = Math.max(0, Math.min(100, Math.round((currentExp / cost1) * 100)));
  const ratio = cost10 / cost1;
  const pointsToRank = Math.max(0, Math.min(10, Math.round(20 - ratio)));
  return { pctToNextPoint, pointsToRank };
}

/** Header, rule lines, legacy enrichment lines, and blank lines inside a trainer table block. */
export function isSkillTrainTableMetaLine(line: string): boolean {
  const t = line.replace(/\r$/, "").trim();
  if (!t) return true;
  if (TRAIN_TABLE_HEADER.test(line)) return true;
  if (TRAIN_TABLE_SEP.test(t)) return true;
  if (/^Name of skill/i.test(t)) return true;
  if (/^\s+(?:Points|1 Point|5 Points|10 points)/i.test(line)) return true;
  if (SKILL_TRAIN_ENRICHED_MARK.test(t)) return true;
  return false;
}

export type SkillTrainLogPart =
  | { type: "text"; text: string }
  | { type: "table"; rows: SkillTrainRow[] };

/** Split a rule line that was glued to the next skill row without a newline. */
function splitGluedSkillTrainLines(text: string): string[] {
  const lines: string[] = [];
  for (const line of text.split("\n")) {
    const t = line.replace(/\r$/, "");
    const m = t.match(/^([-=]{10,})([A-Za-z].*)$/);
    if (m) {
      lines.push(m[1]!);
      lines.push(m[2]!);
      continue;
    }
    lines.push(t);
  }
  return lines;
}

/** Split trainer table blocks out of MUD output for ASCII reformatting. */
export function splitSkillTrainLogParts(text: string): SkillTrainLogPart[] {
  if (!text || !TRAIN_TABLE_HEADER.test(text)) return [{ type: "text", text }];

  const lines = splitGluedSkillTrainLines(text);
  const parts: SkillTrainLogPart[] = [];
  let textStart = 0;
  let i = 0;

  const flushText = (end: number) => {
    if (end <= textStart) return;
    const chunk = lines.slice(textStart, end).join("\n");
    if (chunk) parts.push({ type: "text", text: chunk });
    textStart = end;
  };

  while (i < lines.length) {
    if (!TRAIN_TABLE_HEADER.test(lines[i]!)) {
      i++;
      continue;
    }

    let start = i;
    while (start > 0 && isSkillTrainTableMetaLine(lines[start - 1]!)) start--;

    const rows: SkillTrainRow[] = [];
    let end = start;
    while (end < lines.length) {
      const line = lines[end]!;
      const row = parseSkillTrainRow(line);
      if (row) {
        rows.push(row);
        end++;
        continue;
      }
      if (isSkillTrainTableMetaLine(line)) {
        end++;
        continue;
      }
      if (rows.length > 0) {
        if (skillTrainRowsFollow(lines, end + 1)) {
          end++;
          continue;
        }
        break;
      }
      end++;
    }

    if (rows.length === 0) {
      i++;
      continue;
    }

    flushText(start);
    parts.push({ type: "table", rows });
    textStart = end;
    i = end;
  }

  flushText(lines.length);
  if (parts.length === 0) return [{ type: "text", text }];
  return mergeAdjacentSkillTrainParts(parts);
}

/** Loreman pagination: extra skills after the first rule line, with no repeated header. */
function collectOrphanSkillTrainRows(text: string): { rows: SkillTrainRow[]; start: number; end: number } | null {
  const lines = splitGluedSkillTrainLines(text);
  let best: { rows: SkillTrainRow[]; start: number; end: number } | null = null;

  for (let i = 0; i < lines.length; i++) {
    if (TRAIN_TABLE_HEADER.test(lines[i]!)) continue;
    const row = parseSkillTrainRow(lines[i]!);
    if (!row) continue;

    const rows: SkillTrainRow[] = [row];
    let end = i + 1;
    while (end < lines.length) {
      const line = lines[end]!;
      const next = parseSkillTrainRow(line);
      if (next) {
        rows.push(next);
        end++;
        continue;
      }
      if (isSkillTrainTableMetaLine(line)) {
        end++;
        continue;
      }
      if (skillTrainRowsFollow(lines, end + 1)) {
        end++;
        continue;
      }
      break;
    }
    if (!best || rows.length > best.rows.length) best = { rows, start: i, end };
    i = end - 1;
  }
  return best;
}

function mergeAdjacentSkillTrainParts(parts: SkillTrainLogPart[]): SkillTrainLogPart[] {
  const out: SkillTrainLogPart[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (part.type === "table") {
      out.push(part);
      continue;
    }
    const orphan = collectOrphanSkillTrainRows(part.text);
    if (!orphan || orphan.rows.length === 0) {
      out.push(part);
      continue;
    }
    const prev = out[out.length - 1];
    if (prev?.type === "table") {
      prev.rows.push(...orphan.rows);
      const before = part.text.slice(0, lineOffset(part.text, orphan.start));
      const after = part.text.slice(lineOffset(part.text, orphan.end));
      const rest = `${before}${after}`;
      if (rest.trim()) out.push({ type: "text", text: rest });
      continue;
    }
    const before = part.text.slice(0, lineOffset(part.text, orphan.start));
    const after = part.text.slice(lineOffset(part.text, orphan.end));
    if (before) out.push({ type: "text", text: before });
    out.push({ type: "table", rows: orphan.rows });
    if (after.trim()) out.push({ type: "text", text: after });
  }
  return out;
}

function lineOffset(text: string, lineIndex: number): number {
  if (lineIndex <= 0) return 0;
  let n = 0;
  for (let i = 0; i < lineIndex; i++) {
    const nl = text.indexOf("\n", n);
    if (nl === -1) return text.length;
    n = nl + 1;
  }
  return n;
}

/** Format trainer skill rows that arrive without the Cost-to-Train header (paginated tail). */
export function enrichOrphanSkillTrainRows(text: string): string {
  if (!text || TRAIN_TABLE_HEADER.test(text)) return text;
  const normalized = splitGluedSkillTrainLines(text).join("\n");
  const orphan = collectOrphanSkillTrainRows(normalized);
  if (!orphan || orphan.rows.length === 0) return text;
  const before = normalized.slice(0, lineOffset(normalized, orphan.start));
  const after = normalized.slice(lineOffset(normalized, orphan.end));
  let out = before;
  if (out.length > 0 && !out.endsWith("\n")) out += "\n";
  out += formatSkillTrainTableAscii(orphan.rows);
  out += after;
  return out;
}

export const ASCII_NAME_W = 17;
const ASCII_BAR_INNER = 10;
export const ASCII_COST_W = 6;
/** Same width as `[${ASCII_BAR_INNER} chars]` — no percentage suffix. */
const ASCII_RANK_W = ASCII_BAR_INNER + 2;

function padRight(s: string, w: number): string {
  if (s.length >= w) return s.slice(0, w);
  return s + " ".repeat(w - s.length);
}

function padLeft(s: string, w: number): string {
  if (s.length >= w) return s.slice(-w);
  return " ".repeat(w - s.length) + s;
}

/** `[#####.....]` style bar, ASCII `#` / `.` only. */
export function asciiSkillProgressBar(pct: number, inner = ASCII_BAR_INNER): string {
  const filled = Math.min(inner, Math.max(0, Math.round((pct / 100) * inner)));
  return `[${"#".repeat(filled)}${".".repeat(inner - filled)}]`;
}

/** Progress through the current rank tier; empty slots = points until cost doubles. */
export function asciiRankProgressBar(pointsToRank: number, inner = ASCII_BAR_INNER): string {
  const clamped = Math.max(0, Math.min(inner, pointsToRank));
  const filled = inner - clamped;
  return `[${"#".repeat(filled)}${".".repeat(clamped)}]`;
}

function tableRule(widths: readonly number[]): string {
  return `+${widths.map((w) => "-".repeat(w + 2)).join("+")}+`;
}

function tableRow(cells: string[], widths: readonly number[], left: boolean[] = []): string {
  return `|${widths.map((w, i) => {
    const raw = cells[i] ?? "";
    const c = left[i] ? padLeft(raw, w) : padRight(raw, w);
    return ` ${c} `;
  }).join("|")}|`;
}

function tableTitle(text: string, widths: readonly number[]): string {
  const inner = widths.reduce((sum, w) => sum + w + 2, 0) + (widths.length - 1);
  return `| ${padRight(text, inner)} |`;
}

function skillTrainTableWidths(rows: SkillTrainRow[]): number[] {
  const len = (s: string) => s.length;
  const expCells = rows.map((r) => r.currentExpText ?? String(r.currentExp));
  const c1 = rows.map((r) => r.cost1Text ?? String(r.cost1));
  const c5 = rows.map((r) => r.cost5Text ?? String(r.cost5));
  const c10 = rows.map((r) => r.cost10Text ?? String(r.cost10));
  return [
    Math.max(ASCII_NAME_W, len("Skill"), ...rows.map((r) => r.name.length)),
    Math.max(5, len("Exp"), ...expCells.map(len)),
    17,
    Math.max(ASCII_COST_W, len("x1"), ...c1.map(len)),
    Math.max(ASCII_COST_W, len("x5"), ...c5.map(len)),
    Math.max(ASCII_COST_W, len("x10"), ...c10.map(len)),
    ASCII_RANK_W,
  ];
}

/** Box-drawn ASCII table (7-bit `+`, `-`, `|` only). */
export function formatSkillTrainTableAscii(rows: SkillTrainRow[]): string {
  if (rows.length === 0) return "";

  const widths = skillTrainTableWidths(rows);
  const hdrLeft = [false, true, false, true, true, true, false] as const;
  const hr = tableRule(widths);
  const lines: string[] = [
    hr,
    tableTitle("Skill training", widths),
    hr,
    tableRow(["Skill", "Exp", "Progress", "x1", "x5", "x10", "Rank"], widths, [...hdrLeft]),
    hr,
  ];

  for (const row of rows) {
    const expCell = row.currentExpText ?? String(row.currentExp);
    const c1 = row.cost1Text ?? String(row.cost1);
    const c5 = row.cost5Text ?? String(row.cost5);
    const c10 = row.cost10Text ?? String(row.cost10);
    let prog = "—";
    let rank = "—";
    if (skillTrainRowHasProgress(row)) {
      const { pctToNextPoint, pointsToRank } = skillTrainProgress(row);
      prog = `${asciiSkillProgressBar(pctToNextPoint)} ${padLeft(String(pctToNextPoint), 3)}%`;
      rank = asciiRankProgressBar(pointsToRank);
    }
    lines.push(tableRow([row.name, expCell, prog, c1, c5, c10, rank], widths, [...hdrLeft]));
  }
  lines.push(hr);
  return `${lines.join("\n")}\n`;
}

/** Replace raw trainer tables with an ASCII layout (display path only; scrollback stays raw). */
export function enrichSkillTrainTables(text: string): string {
  if (!text) return text;
  if (!TRAIN_TABLE_HEADER.test(text)) return enrichOrphanSkillTrainRows(text);
  const parts = splitSkillTrainLogParts(text);
  if (parts.length === 1 && parts[0]!.type === "text") return text;

  let out = "";
  for (const part of parts) {
    if (part.type === "text") {
      out += part.text;
      continue;
    }
    if (out.length > 0 && !out.endsWith("\n")) out += "\n";
    out += formatSkillTrainTableAscii(part.rows);
  }
  return out;
}
