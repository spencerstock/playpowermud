import {
  ASCII_COST_W,
  ASCII_NAME_W,
  asciiRankProgressBar,
  asciiSkillProgressBar,
  skillTrainProgress,
} from "./skillTrainTable.js";
import type { SkillTrainCostStore } from "./skillTrainCostStore.js";

/** `skills` / `skills -p` header line. */
export const SKILLS_TABLE_HEADER = /Skill\s+Proficiency/i;
export const SKILLS_ENRICHED_MARK = /^\+\-+\+/;

export type SkillsRow = {
  name: string;
  prof: string;
  exp: number;
  /** MUD prints `MAX` when the skill cannot gain more experience at this rank. */
  expMax?: boolean;
  raw: string;
};

const SKILLS_SEP = /^[-=]{10,}$/;

/** Paginated `skills` tail: rule line + rows, no repeated header. */
function collectOrphanSkillsRows(text: string): { rows: SkillsRow[]; start: number; end: number } | null {
  const lines = splitGluedSkillsLines(text);
  let best: { rows: SkillsRow[]; start: number; end: number } | null = null;

  for (let i = 0; i < lines.length; i++) {
    if (SKILLS_TABLE_HEADER.test(lines[i]!)) continue;
    const row = parseSkillsRow(lines[i]!);
    if (!row) continue;

    const rows: SkillsRow[] = [row];
    let end = i + 1;
    while (end < lines.length) {
      const line = lines[end]!;
      const next = parseSkillsRow(line);
      if (next) {
        rows.push(next);
        end++;
        continue;
      }
      if (isSkillsTableMetaLine(line)) {
        end++;
        continue;
      }
      if (skillsRowsFollow(lines, end + 1)) {
        end++;
        continue;
      }
      break;
    }
    let start = i;
    while (start > 0 && isSkillsTableMetaLine(lines[start - 1]!)) start--;
    if (!best || rows.length > best.rows.length) best = { rows, start, end };
    i = end - 1;
  }
  return best && best.rows.length >= 2 ? best : null;
}

export function textContainsSkillsTable(text: string): boolean {
  if (!text) return false;
  if (SKILLS_TABLE_HEADER.test(text)) return true;
  return collectOrphanSkillsRows(text) != null;
}

/** Hold MUD output briefly so paginated skill lists arrive in one paint pass. */
export function skillsOutputNeedsDebounce(text: string): boolean {
  return textContainsSkillsTable(text);
}

/** `Backstab   Fair   16106` or `Hide   Almost nonexistent   0`. */
export function parseSkillsRow(line: string): SkillsRow | null {
  const t = line.replace(/\r$/, "").trimEnd();
  if (!t || SKILLS_ENRICHED_MARK.test(t.trim())) return null;
  const m = t.match(/^([A-Za-z][A-Za-z0-9 '+-]+?)\s{2,}([A-Za-z][A-Za-z ]*?)\s{2,}(\d+|MAX)\s*$/i);
  if (!m || /^Skill$/i.test(m[1]!)) return null;
  const expMax = /^max$/i.test(m[3]!);
  return {
    name: m[1]!.trim(),
    prof: m[2]!.trim(),
    exp: expMax ? 0 : Number(m[3]),
    expMax,
    raw: line.replace(/\r$/, ""),
  };
}

function isSkillsTableMetaLine(line: string): boolean {
  const t = line.replace(/\r$/, "").trim();
  if (!t) return true;
  if (SKILLS_TABLE_HEADER.test(line)) return true;
  if (SKILLS_SEP.test(t)) return true;
  return false;
}

function skillsRowsFollow(lines: string[], from: number): boolean {
  for (let j = from; j < lines.length; j++) {
    const t = lines[j]!.replace(/\r$/, "").trim();
    if (!t) continue;
    if (SKILLS_SEP.test(t)) continue;
    if (isSkillsTableMetaLine(lines[j]!)) continue;
    return parseSkillsRow(lines[j]!) != null;
  }
  return false;
}

export type SkillsLogPart =
  | { type: "text"; text: string }
  | { type: "table"; rows: SkillsRow[]; raw: string };

function splitGluedSkillsLines(text: string): string[] {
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

function mergeOrphanSkillsParts(parts: SkillsLogPart[]): SkillsLogPart[] {
  const out: SkillsLogPart[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (part.type === "table") {
      out.push(part);
      continue;
    }
    const lines = splitGluedSkillsLines(part.text);
    const orphan = collectOrphanSkillsRows(lines.join("\n"));
    if (!orphan || orphan.rows.length === 0) {
      out.push(part);
      continue;
    }
    const prev = out[out.length - 1];
    const raw = lines.slice(orphan.start, orphan.end).join("\n");
    if (prev?.type === "table") {
      prev.rows.push(...orphan.rows);
      prev.raw = `${prev.raw}\n${raw}`;
      const rest = [...lines.slice(0, orphan.start), ...lines.slice(orphan.end)].join("\n");
      if (rest.trim()) out.push({ type: "text", text: rest });
      continue;
    }
    const before = lines.slice(0, orphan.start).join("\n");
    const after = lines.slice(orphan.end).join("\n");
    if (before.trim()) out.push({ type: "text", text: before });
    out.push({ type: "table", rows: orphan.rows, raw });
    if (after.trim()) out.push({ type: "text", text: after });
  }
  return out;
}

function splitSkillsLogPartsWithHeader(text: string): SkillsLogPart[] {
  const lines = splitGluedSkillsLines(text);
  const parts: SkillsLogPart[] = [];
  let textStart = 0;
  let i = 0;

  const flushText = (end: number) => {
    if (end <= textStart) return;
    const chunk = lines.slice(textStart, end).join("\n");
    if (chunk) parts.push({ type: "text", text: chunk });
    textStart = end;
  };

  while (i < lines.length) {
    if (!SKILLS_TABLE_HEADER.test(lines[i]!)) {
      i++;
      continue;
    }

    let start = i;
    while (start > 0 && isSkillsTableMetaLine(lines[start - 1]!)) start--;

    const rows: SkillsRow[] = [];
    let end = start;
    while (end < lines.length) {
      const line = lines[end]!;
      const row = parseSkillsRow(line);
      if (row) {
        rows.push(row);
        end++;
        continue;
      }
      if (isSkillsTableMetaLine(line)) {
        end++;
        continue;
      }
      if (rows.length > 0) {
        if (skillsRowsFollow(lines, end + 1)) {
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
    parts.push({ type: "table", rows, raw: lines.slice(start, end).join("\n") });
    textStart = end;
    i = end;
  }

  flushText(lines.length);
  return parts;
}

export function splitSkillsLogParts(text: string): SkillsLogPart[] {
  if (!text) return [{ type: "text", text: "" }];

  const base = SKILLS_TABLE_HEADER.test(text)
    ? splitSkillsLogPartsWithHeader(text)
    : [{ type: "text", text } as SkillsLogPart];

  const merged = mergeOrphanSkillsParts(base);
  if (merged.length === 0) return [{ type: "text", text }];
  return merged;
}

const PROF_W = 20;
const ASCII_BAR_INNER = 10;
const ASCII_RANK_W = ASCII_BAR_INNER + 2;

function padRight(s: string, w: number): string {
  if (s.length >= w) return s.slice(0, w);
  return s + " ".repeat(w - s.length);
}

function padLeft(s: string, w: number): string {
  if (s.length >= w) return s.slice(-w);
  return " ".repeat(w - s.length) + s;
}

function skillsTableWidths(rows: SkillsRow[]): number[] {
  const len = (s: string) => s.length;
  const expCells = rows.map((r) => (r.expMax ? "—" : String(r.exp)));
  const minExpW = Math.max(5, len("Exp"), ...expCells.map(len));
  return [ASCII_NAME_W, PROF_W, minExpW, 17, ASCII_COST_W, ASCII_RANK_W];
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

function rowHasCachedCost(store: SkillTrainCostStore, row: SkillsRow): boolean {
  return store.get(row.name) != null;
}

export function formatSkillsTableAscii(rows: SkillsRow[], store: SkillTrainCostStore): string {
  if (rows.length === 0) return "";

  const widths = skillsTableWidths(rows);
  const hdrLeft = [false, false, true, false, true, false] as const;
  const hr = tableRule(widths);
  const lines: string[] = [
    hr,
    tableTitle("Skills", widths),
    hr,
    tableRow(["Skill", "Proficiency", "Exp", "Progress", "x1", "Rank"], widths, [...hdrLeft]),
    hr,
  ];

  for (const row of rows) {
    const cached = store.get(row.name);
    let prog = "—";
    let x1 = "—";
    let rank = "—";
    const expCell = row.expMax ? "—" : String(row.exp);
    if (!row.expMax && cached && cached.cost1 > 0) {
      const { pctToNextPoint, pointsToRank } = skillTrainProgress({
        currentExp: row.exp,
        cost1: cached.cost1,
        cost10: cached.cost10 > 0 ? cached.cost10 : cached.cost1 * 10,
      });
      prog = `${asciiSkillProgressBar(pctToNextPoint)} ${padLeft(String(pctToNextPoint), 3)}%`;
      x1 = String(cached.cost1);
      if (!cached.cost10Capped && cached.cost10 > 0) {
        rank = asciiRankProgressBar(pointsToRank);
      }
    }
    lines.push(
      tableRow(
        [row.name, row.prof, expCell, prog, x1, rank],
        widths,
        [...hdrLeft],
      ),
    );
  }
  lines.push(hr);
  return `${lines.join("\n")}\n`;
}

/** Replace raw `skills` tables when at least one row has a saved trainer cost. */
export function enrichSkillsTables(text: string, store: SkillTrainCostStore): string {
  if (!text) return text;
  const parts = splitSkillsLogParts(text);
  if (parts.length === 1 && parts[0]!.type === "text") return text;

  let out = "";
  for (const part of parts) {
    if (part.type === "text") {
      out += part.text;
      continue;
    }
    if (!part.rows.some((r) => rowHasCachedCost(store, r))) {
      out += part.raw;
      if (!out.endsWith("\n")) out += "\n";
      continue;
    }
    if (out.length > 0 && !out.endsWith("\n")) out += "\n";
    out += formatSkillsTableAscii(part.rows, store);
  }
  return out;
}
