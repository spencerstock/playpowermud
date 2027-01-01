import {
  DEFAULT_ALERTS,
  loadAlerts,
  saveAlerts,
  type AlertChannel,
  type AlertEvent,
  type AlertSettings,
} from "../client/alerts.js";
import { loadCommsFilters, saveCommsFilters, type CommsFilters } from "../client/commsFilters.js";
import {
  highlightPlayerNamesEnabled,
  highlightsEnabled,
  loadHighlightRules,
  saveHighlightRules,
  setHighlightPlayerNamesEnabled,
  setHighlightsEnabled,
  setTimestampsEnabled,
  timestampsEnabled,
} from "../client/highlightsStore.js";
import {
  DEFAULT_OUTPUT_FILTERS,
  loadOutputFilters,
  saveOutputFilters,
  type OutputFilterSettings,
} from "../client/outputFilters.js";
import {
  deleteSessionLog,
  downloadSessionLog,
  listSessionLogs,
  searchSessionLog,
  sessionLogEnabled,
  setSessionLogEnabled,
  type SessionLogMeta,
} from "../client/sessionLog.js";
import type { HighlightRuleDef } from "../highlights/starter.js";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

export type QolSettingsMenu = {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
};

export function createQolSettingsMenu(opts: {
  onClose?: () => void;
  onChange?: () => void;
}): QolSettingsMenu {
  const backdrop = el("div", { class: "client-dialog-backdrop", hidden: "true", role: "presentation" });
  const dialog = el("div", {
    class: "client-dialog qol-settings-dialog",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": "qol-dialog-title",
  });
  const header = el("div", { class: "client-dialog-head" });
  const title = el("h2", { class: "client-dialog-title", id: "qol-dialog-title" }, "Comms & terminal");
  const closeBtn = el("button", { type: "button", class: "client-dialog-close", title: "Close (Escape)" }, "×");
  header.append(title, closeBtn);
  const body = el("div", { class: "qol-settings-body" });
  dialog.append(header, body);
  backdrop.append(dialog);
  document.body.append(backdrop);

  let open = false;

  function close(): void {
    if (!open) return;
    open = false;
    backdrop.hidden = true;
    document.body.classList.remove("client-dialog-open");
    opts.onClose?.();
  }

  closeBtn.addEventListener("click", close);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  function section(title: string): HTMLElement {
    const s = el("section", { class: "qol-section" });
    s.append(el("h3", {}, title));
    body.append(s);
    return s;
  }

  function check(label: string, checked: boolean, onChange: (v: boolean) => void): HTMLLabelElement {
    const lab = el("label", { class: "qol-check" });
    const input = el("input", { type: "checkbox" }) as HTMLInputElement;
    input.checked = checked;
    input.addEventListener("change", () => {
      onChange(input.checked);
      opts.onChange?.();
    });
    lab.append(input, document.createTextNode(` ${label}`));
    return lab;
  }

  function rebuild(): void {
    body.replaceChildren();

    // ---- Comms filters ----
    const commsSec = section("Comms channels");
    commsSec.append(
      el("p", { class: "qol-help" }, "Filter what appears in the Comms panel. Dev channels stay off unless you opt in."),
    );
    let filters = loadCommsFilters();
    const filterKeys: { key: keyof CommsFilters; label: string }[] = [
      { key: "tell", label: "Tells" },
      { key: "say", label: "Says" },
      { key: "shout", label: "Shouts" },
      { key: "guild", label: "Guild channels" },
      { key: "group", label: "Group chat" },
      { key: "emote", label: "Emotes" },
      { key: "includeDev", label: "Include [dev] / immortal channels" },
    ];
    for (const f of filterKeys) {
      commsSec.append(
        check(f.label, Boolean(filters[f.key]), (v) => {
          filters = { ...filters, [f.key]: v };
          saveCommsFilters(filters);
        }),
      );
    }

    // ---- Highlights ----
    const hiSec = section("Visual highlights");
    hiSec.append(el("p", { class: "qol-help" }, "Display only — never sends commands. Starter set for PowerMUD loot, danger, and tells."));
    hiSec.append(
      check("Enable highlights", highlightsEnabled(), (v) => setHighlightsEnabled(v)),
      check("Highlight discovered player names", highlightPlayerNamesEnabled(), (v) => setHighlightPlayerNamesEnabled(v)),
    );
    const rules = loadHighlightRules();
    const list = el("div", { class: "qol-hi-list" });
    for (const rule of rules.filter((r) => r.builtin)) {
      list.append(
        check(`${rule.label} (${rule.category})`, rule.active, (v) => {
          const next = loadHighlightRules().map((r) => (r.id === rule.id ? { ...r, active: v } : r));
          saveHighlightRules(next);
        }),
      );
    }
    hiSec.append(list);

    const customRow = el("div", { class: "qol-row" });
    const customMatch = el("input", {
      type: "text",
      class: "qol-input",
      placeholder: "Custom match (plain text)",
      "aria-label": "Custom highlight match",
    }) as HTMLInputElement;
    const addBtn = el("button", { type: "button", class: "qol-btn" }, "Add highlight");
    addBtn.addEventListener("click", () => {
      const match = customMatch.value.trim();
      if (!match) return;
      const next = loadHighlightRules();
      const id = `custom-${Date.now()}`;
      const rule: HighlightRuleDef = {
        id,
        label: match,
        category: "custom",
        regexSource: match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        style: { fg: "#fce94f", bold: true },
        active: true,
      };
      next.push(rule);
      saveHighlightRules(next);
      customMatch.value = "";
      rebuild();
      opts.onChange?.();
    });
    customRow.append(customMatch, addBtn);
    hiSec.append(customRow);

    // ---- Alerts ----
    const alertSec = section("Alerts (opt-in)");
    alertSec.append(
      el("p", { class: "qol-help" }, "All off by default. Browser notifications need permission when first enabled."),
    );
    let alerts = loadAlerts();
    const events: { key: AlertEvent; label: string }[] = [
      { key: "tell", label: "Incoming tell" },
      { key: "lowHealth", label: "Low health" },
      { key: "death", label: "Death" },
      { key: "disconnect", label: "Disconnect" },
    ];
    const channels: { key: AlertChannel; label: string }[] = [
      { key: "notify", label: "Notify" },
      { key: "sound", label: "Sound" },
      { key: "vibrate", label: "Vibrate" },
    ];
    for (const ev of events) {
      const row = el("div", { class: "qol-alert-row" });
      row.append(el("div", { class: "qol-alert-label" }, ev.label));
      for (const ch of channels) {
        row.append(
          check(ch.label, alerts[ev.key][ch.key], (v) => {
            alerts = {
              ...alerts,
              [ev.key]: { ...alerts[ev.key], [ch.key]: v },
            } as AlertSettings;
            saveAlerts(alerts);
            if (v && ch.key === "notify" && "Notification" in window && Notification.permission === "default") {
              void Notification.requestPermission();
            }
          }),
        );
      }
      alertSec.append(row);
    }
    const pctLab = el("label", { class: "qol-field" }, "Low health at or below %");
    const pct = el("input", {
      type: "number",
      class: "qol-input",
      min: "1",
      max: "100",
      value: String(alerts.lowHealthPct || DEFAULT_ALERTS.lowHealthPct),
    }) as HTMLInputElement;
    pct.addEventListener("change", () => {
      const n = Number(pct.value);
      if (!Number.isFinite(n) || n < 1 || n > 100) return;
      alerts = { ...alerts, lowHealthPct: Math.floor(n) };
      saveAlerts(alerts);
      opts.onChange?.();
    });
    pctLab.append(pct);
    alertSec.append(pctLab);

    // ---- Output filters ----
    const outSec = section("Output filters");
    outSec.append(
      el("p", { class: "qol-help" }, "Affects the terminal display only. Saved session logs keep the full text."),
    );
    let out = loadOutputFilters();
    outSec.append(
      check("Collapse repeated prompts", out.collapseRepeatedPrompts, (v) => {
        out = { ...out, collapseRepeatedPrompts: v };
        saveOutputFilters(out);
      }),
      check("Collapse repeated lines", out.collapseRepeatedLines, (v) => {
        out = { ...out, collapseRepeatedLines: v };
        saveOutputFilters(out);
      }),
      check("Hide matching shouts", out.hideMatchingShouts, (v) => {
        out = { ...out, hideMatchingShouts: v };
        saveOutputFilters(out);
      }),
    );
    const shoutLab = el("label", { class: "qol-field" }, "Shout hide patterns (one per line)");
    const shoutArea = el("textarea", {
      class: "qol-textarea",
      rows: "3",
      placeholder: "auction\n/spam/i",
    }) as HTMLTextAreaElement;
    shoutArea.value = (out.shoutPatterns ?? DEFAULT_OUTPUT_FILTERS.shoutPatterns).join("\n");
    shoutArea.addEventListener("change", () => {
      out = {
        ...out,
        shoutPatterns: shoutArea.value
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      saveOutputFilters(out);
      opts.onChange?.();
    });
    shoutLab.append(shoutArea);
    outSec.append(shoutLab);

    // ---- Terminal ----
    const termSec = section("Terminal");
    termSec.append(
      check("Show timestamps on output lines", timestampsEnabled(), (v) => setTimestampsEnabled(v)),
      el("p", { class: "qol-help" }, "Find: Ctrl/Cmd+F (or Menu → Find in scrollback)."),
    );

    // ---- Session logs ----
    const logSec = section("Session logs");
    logSec.append(
      el("p", { class: "qol-help" }, "Optional IndexedDB log of this browser session. Passwords are never stored."),
      check("Save session output to IndexedDB", sessionLogEnabled(), (v) => {
        setSessionLogEnabled(v);
      }),
    );
    const logTools = el("div", { class: "qol-log-tools" });
    const searchInput = el("input", {
      type: "search",
      class: "qol-input",
      placeholder: "Search latest log…",
    }) as HTMLInputElement;
    const searchBtn = el("button", { type: "button", class: "qol-btn" }, "Search");
    const results = el("pre", { class: "qol-log-results" });
    const metaList = el("div", { class: "qol-log-meta" });

    async function refreshLogs(): Promise<void> {
      metaList.replaceChildren();
      let rows: SessionLogMeta[] = [];
      try {
        rows = await listSessionLogs();
      } catch (err) {
        metaList.append(el("p", {}, `Could not read logs: ${err instanceof Error ? err.message : String(err)}`));
        return;
      }
      if (!rows.length) {
        metaList.append(el("p", { class: "qol-help" }, "No saved sessions yet."));
        return;
      }
      for (const row of rows.slice(0, 12)) {
        const item = el("div", { class: "qol-log-item" });
        const when = new Date(row.startedAt).toLocaleString();
        item.append(
          el("div", {}, `${when} · ${row.character ?? "?"} · ${row.lineCount} lines`),
        );
        const actions = el("div", { class: "qol-row" });
        const dl = el("button", { type: "button", class: "qol-btn" }, "Download");
        dl.addEventListener("click", async () => {
          const file = await downloadSessionLog(row.id);
          const blob = new Blob([file.text], { type: "text/plain" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = file.filename;
          a.click();
          URL.revokeObjectURL(url);
        });
        const del = el("button", { type: "button", class: "qol-btn" }, "Delete");
        del.addEventListener("click", async () => {
          await deleteSessionLog(row.id);
          await refreshLogs();
        });
        actions.append(dl, del);
        item.append(actions);
        metaList.append(item);
      }
    }

    searchBtn.addEventListener("click", async () => {
      const rows = await listSessionLogs();
      const latest = rows[0];
      if (!latest) {
        results.textContent = "No logs.";
        return;
      }
      const hits = await searchSessionLog(latest.id, searchInput.value, 80);
      results.textContent = hits.length ? hits.join("\n") : "(no matches)";
    });

    logTools.append(searchInput, searchBtn);
    logSec.append(logTools, results, metaList);
    void refreshLogs();
  }

  return {
    open() {
      rebuild();
      open = true;
      backdrop.hidden = false;
      document.body.classList.add("client-dialog-open");
    },
    close,
    isOpen: () => open,
  };
}
