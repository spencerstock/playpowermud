/**
 * HUD / input / mobile / display QoL helpers mounted from app.ts.
 * Keeps shared-file churn small for parallel PRs.
 */

import {
  activeSkillCooldowns,
  cooldownSecondsLeft,
  noteSkillCooldowns,
  type ActiveSkillCooldown,
} from "../game/skillCooldowns.js";
import { enemyConditionTone } from "../game/enemyCondition.js";
import {
  createSessionXpState,
  noteSessionXp,
  noteSessionXpGainLine,
  resetSessionXp,
  sessionXpGained,
  sessionXpPerHour,
  type SessionXpState,
} from "../game/sessionXp.js";
import {
  DEFAULT_DISPLAY_SETTINGS,
  FONT_SIZE_DEFAULT,
  loadDisplaySettings,
  mobileFitFontSize,
  saveDisplaySettings,
  type DisplaySettings,
} from "../client/displaySettings.js";
import {
  addCustomTimer,
  cancelCustomTimer,
  dueTimers,
  loadCustomTimers,
  parseSlashTimerLine,
  saveCustomTimers,
  secondsLeft,
  type CustomTimer,
} from "../client/customTimers.js";
import {
  bindWakeLockVisibility,
  registerServiceWorker,
  requestPersistentStorage,
  setScreenWakeLock,
} from "../client/browserShell.js";
import { hasSeenFirstRunGuide, showFirstRunGuide } from "./firstRunGuide.js";
import { mountMobileExitPad } from "./mobileExitPad.js";
import {
  extractRoomEntityWords,
  mergeRoomWords,
  pushRecentWords,
  tabCompleteWord,
} from "./tabComplete.js";

export type QolDeps = {
  meta: (text: string) => void;
  errorLine: (text: string) => void;
  isMobile: () => boolean;
  mudTerm: {
    setFontSize: (px: number) => void;
    getFontSize: () => number;
    getDims: () => { cols: number; rows: number; widthPx: number };
    fit: () => void;
    applyTheme: (skin: "dark" | "light", highContrast?: boolean) => void;
    onResize: (fn: (dims: { cols: number; rows: number; widthPx: number }) => void) => () => void;
  };
  getSkin: () => "dark" | "light";
  setWindowSize?: (cols: number, rows: number) => void;
  worldPanel: {
    setCombatHud: (extras: {
      cooldowns?: { short: string; label: string; seconds: number }[];
      sessionXp?: number | null;
      sessionXpPerHour?: number | null;
    }) => void;
    getCurrentExits: () => string[];
  } | null;
  onRunExit: (cmd: string) => void;
  srLiveEl: HTMLElement | null;
  combatHudMobileEl: HTMLElement | null;
  timersEl: HTMLElement | null;
  exitPadMount: HTMLElement | null;
};

export type QolController = {
  settings: DisplaySettings;
  sessionXp: SessionXpState;
  applyDisplaySettings: (partial?: Partial<DisplaySettings>, announce?: boolean) => void;
  syncMobileFontFit: () => void;
  noteMudOutput: (text: string) => void;
  noteCommandText: (text: string) => void;
  noteGameSnapshot: (snap: {
    character?: string | null;
    status?: { exp?: number } | null;
    vitals?: { attacker?: string } | null;
    inCombat?: boolean;
    phase?: string;
  }) => void;
  onConnected: () => void;
  onDisconnected: () => void;
  tabComplete: (line: string, cursor: number) => { text: string; cursor: number } | null;
  handleTimerSlash: (line: string) => boolean;
  refreshExitPad: () => void;
  tick: () => void;
};

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function mountHudInputQol(deps: QolDeps): QolController {
  let settings = loadDisplaySettings(storage());
  const sessionXp = createSessionXpState();
  const cooldownMap = new Map<string, ActiveSkillCooldown>();
  const recentWords: string[] = [];
  const roomWords: string[] = [];
  let timers = loadCustomTimers(storage());
  let tabCycle = { prefix: "", index: 0 };
  let lastAttacker = "";

  const exitPad = deps.exitPadMount
    ? mountMobileExitPad({ mount: deps.exitPadMount, onExit: deps.onRunExit })
    : null;

  void registerServiceWorker();
  void requestPersistentStorage().then((ok) => {
    if (ok) deps.meta("Browser will try to keep maps and settings.");
  });
  bindWakeLockVisibility(() => settings.wakeLock);

  function persist(): void {
    saveDisplaySettings(storage(), settings);
  }

  function persistTimers(): void {
    saveCustomTimers(storage(), timers);
  }

  function renderTimers(): void {
    const el = deps.timersEl;
    if (!el) return;
    const now = Date.now();
    timers = timers.filter((t) => t.until > now - 2_000);
    if (!timers.length) {
      el.hidden = true;
      el.replaceChildren();
      return;
    }
    el.hidden = false;
    el.replaceChildren();
    for (const t of timers) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "custom-timer-chip";
      const left = secondsLeft(t.until, now);
      row.textContent = left > 0 ? `${t.label} ${left}s` : `${t.label} done`;
      row.title = "Click to cancel";
      row.addEventListener("click", () => {
        timers = cancelCustomTimer(timers, t.id);
        persistTimers();
        renderTimers();
      });
      el.append(row);
    }
  }

  function pushHud(): void {
    const now = Date.now();
    const cds = activeSkillCooldowns(cooldownMap, now).map((c) => ({
      short: c.short,
      label: c.label,
      seconds: cooldownSecondsLeft(c.until, now),
    }));
    deps.worldPanel?.setCombatHud({
      cooldowns: cds,
      sessionXp: sessionXpGained(sessionXp),
      sessionXpPerHour: sessionXpPerHour(sessionXp, now),
    });

    const mobile = deps.combatHudMobileEl;
    if (mobile) {
      const bits: string[] = [];
      if (lastAttacker) bits.push(`Foe: ${lastAttacker}`);
      for (const c of cds) bits.push(`${c.short} ${c.seconds}s`);
      const gained = sessionXpGained(sessionXp);
      if (gained != null && gained > 0) bits.push(`+${gained} xp`);
      mobile.hidden = !deps.isMobile() || bits.length === 0;
      mobile.textContent = bits.join(" · ");
    }
  }

  function applyFont(): void {
    if (deps.isMobile() && settings.fontMode === "mobile-fit") {
      syncMobileFontFit();
      return;
    }
    deps.mudTerm.setFontSize(settings.fontSize);
  }

  let fitting = false;
  function syncMobileFontFit(): void {
    if (fitting) return;
    fitting = true;
    try {
      if (!(deps.isMobile() && settings.fontMode === "mobile-fit")) {
        deps.mudTerm.setFontSize(settings.fontSize);
        publishNaws();
        return;
      }
      const width = deps.mudTerm.getDims().widthPx || document.getElementById("log")?.clientWidth || 320;
      const fit = mobileFitFontSize({
        widthPx: Math.max(120, width - 8),
        minFontPx: settings.minFontSize,
        maxFontPx: 20,
      });
      deps.mudTerm.setFontSize(fit.fontSize);
      publishNaws();
    } finally {
      fitting = false;
    }
  }

  function publishNaws(): void {
    deps.mudTerm.fit();
    const d = deps.mudTerm.getDims();
    deps.setWindowSize?.(d.cols, d.rows);
  }

  function applyDisplaySettings(partial?: Partial<DisplaySettings>, announce = false): void {
    settings = { ...settings, ...partial };
    persist();
    document.documentElement.dataset.contrast = settings.highContrast ? "high" : "";
    document.documentElement.dataset.screenReader = settings.screenReader ? "1" : "";
    deps.mudTerm.applyTheme(deps.getSkin(), settings.highContrast);
    applyFont();
    void setScreenWakeLock(settings.wakeLock && document.visibilityState === "visible");
    if (announce) {
      deps.meta(
        `Display: font ${settings.fontSize}px` +
          (settings.fontMode === "mobile-fit" ? " (mobile fit)" : "") +
          (settings.highContrast ? ", high contrast" : "") +
          (settings.screenReader ? ", screen reader" : ""),
      );
    }
  }

  applyDisplaySettings();
  deps.mudTerm.onResize(() => {
    if (deps.isMobile() && settings.fontMode === "mobile-fit") syncMobileFontFit();
    else publishNaws();
  });

  function noteMudOutput(text: string): void {
    noteSkillCooldowns(text, cooldownMap);
    noteSessionXpGainLine(sessionXp, text);
    mergeRoomWords(roomWords, extractRoomEntityWords(text));
    if (settings.screenReader && deps.srLiveEl) {
      const plain = text.replace(/\x1b\[[0-9;]*m/g, "").trim();
      if (plain) {
        const chunk = plain.slice(-400);
        deps.srLiveEl.textContent = chunk;
      }
    }
    pushHud();
  }

  function noteCommandText(text: string): void {
    pushRecentWords(recentWords, text);
  }

  function noteGameSnapshot(snap: {
    character?: string | null;
    status?: { exp?: number } | null;
    vitals?: { attacker?: string } | null;
    inCombat?: boolean;
    phase?: string;
  }): void {
    if (snap.status?.exp != null) {
      noteSessionXp(sessionXp, snap.status.exp, { character: snap.character ?? null });
    }
    lastAttacker = snap.inCombat ? snap.vitals?.attacker?.trim() || "" : "";
    if (lastAttacker && deps.srLiveEl && settings.screenReader) {
      deps.srLiveEl.textContent = `Enemy condition ${lastAttacker} (${enemyConditionTone(lastAttacker)})`;
    }
    pushHud();
    refreshExitPad();
  }

  function refreshExitPad(): void {
    if (!exitPad) return;
    if (!deps.isMobile()) {
      exitPad.clear();
      return;
    }
    exitPad.setExits(deps.worldPanel?.getCurrentExits() ?? []);
  }

  function onConnected(): void {
    publishNaws();
    if (!hasSeenFirstRunGuide()) {
      showFirstRunGuide({
        beginnerHref: "/wiki/guidebook/",
        onApplyColors: () => {
          applyDisplaySettings({ highContrast: true, fontSize: Math.max(settings.fontSize, 15) }, true);
          deps.meta("Recommended high-contrast colors applied. You can change them in Menu → Display.");
        },
        onDismiss: () => {},
      });
    }
  }

  function onDisconnected(): void {
    resetSessionXp(sessionXp);
    cooldownMap.clear();
    lastAttacker = "";
    pushHud();
    void setScreenWakeLock(false);
  }

  function tabComplete(line: string, cursor: number): { text: string; cursor: number } | null {
    const left = line.slice(0, cursor);
    const m = /([A-Za-z0-9'_-]+)$/.exec(left);
    const prefix = m?.[1] ?? "";
    if (prefix !== tabCycle.prefix) {
      tabCycle = { prefix, index: 0 };
    } else {
      tabCycle.index += 1;
    }
    const hit = tabCompleteWord(line, cursor, { recentWords, roomWords }, tabCycle.index);
    if (!hit) return null;
    tabCycle.index = hit.index;
    return { text: hit.text, cursor: hit.cursor };
  }

  function handleTimerSlash(line: string): boolean {
    const parsed = parseSlashTimerLine(line);
    if (!parsed) return false;
    if (parsed.kind === "error") {
      deps.errorLine(parsed.reason);
      return true;
    }
    if (parsed.kind === "list") {
      if (!timers.length) deps.meta("No timers. Add one: /timer stoneskin 600");
      else {
        deps.meta(
          `Timers (${timers.length}):\n` +
            timers.map((t) => `  ${t.label} — ${secondsLeft(t.until)}s left`).join("\n"),
        );
      }
      return true;
    }
    if (parsed.kind === "clear") {
      timers = [];
      persistTimers();
      renderTimers();
      deps.meta("Timers cleared.");
      return true;
    }
    if (parsed.kind === "cancel") {
      const before = timers.length;
      timers = cancelCustomTimer(timers, parsed.idOrLabel);
      persistTimers();
      renderTimers();
      deps.meta(timers.length < before ? `Cancelled timer “${parsed.idOrLabel}”.` : `No timer matching “${parsed.idOrLabel}”.`);
      return true;
    }
    const res = addCustomTimer(timers, parsed.label, parsed.seconds);
    if ("error" in res) {
      deps.errorLine(res.error);
      return true;
    }
    timers = res.timers;
    persistTimers();
    renderTimers();
    deps.meta(`Timer “${res.added.label}” for ${res.added.seconds}s (notify only — never sends commands).`);
    return true;
  }

  function tick(): void {
    const now = Date.now();
    const due = dueTimers(timers, now);
    for (const t of due) {
      t.notified = true;
      deps.meta(`Timer done: ${t.label}`);
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(`Timer: ${t.label}`, { body: "playpowermud" });
        }
      } catch {
        /* optional */
      }
    }
    if (due.length) {
      timers = timers.filter((t) => t.until > now);
      persistTimers();
    }
    renderTimers();
    pushHud();
    refreshExitPad();
  }

  renderTimers();
  setInterval(tick, 1000);

  return {
    settings,
    sessionXp,
    applyDisplaySettings,
    syncMobileFontFit,
    noteMudOutput,
    noteCommandText,
    noteGameSnapshot,
    onConnected,
    onDisconnected,
    tabComplete,
    handleTimerSlash,
    refreshExitPad,
    tick,
  };
}

export { DEFAULT_DISPLAY_SETTINGS, FONT_SIZE_DEFAULT };
