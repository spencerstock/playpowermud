import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";

export type MudTerminalSkin = "dark" | "light";

const SCROLLBAR_WIDTH = 14;

const DARK_THEME = {
  background: "#0f1419",
  foreground: "#d6dde6",
  cursor: "#d6dde6",
  selectionBackground: "#3465a488",
  scrollbarSliderBackground: "#d6dde644",
  scrollbarSliderHoverBackground: "#d6dde673",
  scrollbarSliderActiveBackground: "#d6dde688",
};

const LIGHT_THEME = {
  background: "#f4f6fa",
  foreground: "#1a1f2e",
  cursor: "#1a1f2e",
  selectionBackground: "#729fcf55",
  scrollbarSliderBackground: "#1a1f2e33",
  scrollbarSliderHoverBackground: "#1a1f2e55",
  scrollbarSliderActiveBackground: "#1a1f2e66",
};

/** Near-black / near-white ANSI palette for high-contrast mode. */
const HIGH_CONTRAST_DARK = {
  background: "#000000",
  foreground: "#ffffff",
  cursor: "#ffffff",
  selectionBackground: "#ffffff66",
  black: "#000000",
  red: "#ff6b6b",
  green: "#5cff8d",
  yellow: "#ffe66d",
  blue: "#74c0ff",
  magenta: "#f783ac",
  cyan: "#66d9e8",
  white: "#ffffff",
  brightBlack: "#adb5bd",
  brightRed: "#ff8787",
  brightGreen: "#8ce99a",
  brightYellow: "#ffec99",
  brightBlue: "#91d0ff",
  brightMagenta: "#faa2c1",
  brightCyan: "#99e9f2",
  brightWhite: "#ffffff",
  scrollbarSliderBackground: "#ffffff44",
  scrollbarSliderHoverBackground: "#ffffff66",
  scrollbarSliderActiveBackground: "#ffffff88",
};

const HIGH_CONTRAST_LIGHT = {
  background: "#ffffff",
  foreground: "#000000",
  cursor: "#000000",
  selectionBackground: "#00000044",
  black: "#000000",
  red: "#c92a2a",
  green: "#2b8a3e",
  yellow: "#e67700",
  blue: "#1864ab",
  magenta: "#9c36b5",
  cyan: "#0b7285",
  white: "#212529",
  brightBlack: "#495057",
  brightRed: "#f03e3e",
  brightGreen: "#37b24d",
  brightYellow: "#f59f00",
  brightBlue: "#1c7ed6",
  brightMagenta: "#ae3ec9",
  brightCyan: "#1098ad",
  brightWhite: "#000000",
  scrollbarSliderBackground: "#00000033",
  scrollbarSliderHoverBackground: "#00000055",
  scrollbarSliderActiveBackground: "#00000066",
};

export type MudTerminal = {
  write: (text: string) => void;
  reset: () => void;
  scrollToBottom: () => void;
  isPinnedToBottom: () => boolean;
  applyTheme: (skin: MudTerminalSkin, highContrast?: boolean) => void;
  setFontSize: (px: number) => void;
  getFontSize: () => number;
  getDims: () => { cols: number; rows: number; widthPx: number };
  fit: () => void;
  onResize: (fn: (dims: { cols: number; rows: number; widthPx: number }) => void) => () => void;
  dispose: () => void;
};

export function createMudTerminal(mount: HTMLElement, scrollbackLines: number): MudTerminal {
  mount.classList.add("mud-xterm-host");
  mount.innerHTML = "";

  let skin: MudTerminalSkin = "dark";
  let highContrast = false;
  const resizeListeners = new Set<(dims: { cols: number; rows: number; widthPx: number }) => void>();

  const term = new Terminal({
    scrollback: scrollbackLines,
    convertEol: true,
    disableStdin: true,
    scrollOnUserInput: false,
    smoothScrollDuration: 0,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
    fontSize: 14,
    lineHeight: 1.35,
    overviewRuler: { width: SCROLLBAR_WIDTH },
    theme: DARK_THEME,
  });

  term.open(mount);
  if (term.textarea) {
    term.textarea.inputMode = "none";
    term.textarea.readOnly = true;
  }

  const fitAddon = new FitAddon();
  term.loadAddon(fitAddon);

  function themeFor(nextSkin: MudTerminalSkin, contrast: boolean) {
    if (contrast) return nextSkin === "light" ? HIGH_CONTRAST_LIGHT : HIGH_CONTRAST_DARK;
    return nextSkin === "light" ? LIGHT_THEME : DARK_THEME;
  }

  function dims() {
    return { cols: term.cols, rows: term.rows, widthPx: mount.clientWidth || 0 };
  }

  function notifyResize(): void {
    const d = dims();
    for (const fn of resizeListeners) {
      try {
        fn(d);
      } catch {
        /* listener errors must not break fit */
      }
    }
  }

  function fitTerminal(): void {
    try {
      fitAddon.fit();
      notifyResize();
    } catch {
      /* mount may have zero size before layout */
    }
  }

  const resizeObserver = new ResizeObserver(() => {
    requestAnimationFrame(fitTerminal);
  });
  resizeObserver.observe(mount);

  requestAnimationFrame(fitTerminal);

  /** Log clicks focus #input for typing; xterm selection survives but copy goes to input. */
  function onCopyShortcut(e: KeyboardEvent): void {
    if (e.code !== "KeyC" && e.key !== "c" && e.key !== "C") return;
    if (!e.metaKey && !e.ctrlKey) return;
    if (e.altKey) return;
    if (!term.hasSelection()) return;
    const text = term.getSelection();
    if (!text) return;
    e.preventDefault();
    e.stopPropagation();
    void navigator.clipboard?.writeText(text);
  }
  document.addEventListener("keydown", onCopyShortcut, true);

  /** True when the live tail is visible (not reading scrollback). */
  function isPinnedToBottom(): boolean {
    const buf = term.buffer.active;
    return buf.viewportY >= buf.baseY;
  }

  /**
   * Reading history must survive the next write. Re-checked when the write finishes.
   * `wasPinned` stops a write's scroll event from re-enabling follow before the
   * finger has actually left the tail.
   */
  let followTail = true;
  let wasPinned = true;

  const latestBtn = document.createElement("button");
  latestBtn.type = "button";
  latestBtn.className = "log-latest";
  latestBtn.textContent = "Latest";
  latestBtn.title = "Jump to the newest text";
  latestBtn.hidden = true;
  mount.append(latestBtn);

  function setFollowTail(next: boolean): void {
    if (followTail === next) return;
    followTail = next;
    latestBtn.hidden = next;
    mount.classList.toggle("mud-log-detached", !next);
  }

  function scrollToBottom(): void {
    setFollowTail(true);
    wasPinned = true;
    term.scrollToBottom();
  }

  latestBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    scrollToBottom();
  });

  const scrollSub = term.onScroll(() => {
    const pinned = isPinnedToBottom();
    if (!pinned) setFollowTail(false);
    else if (!wasPinned) setFollowTail(true);
    wasPinned = pinned;
  });

  const detachTouch = attachTouchScroll(term, mount, () => {
    // Leave the tail immediately. Otherwise xterm keeps following until a full line of drag.
    if (isPinnedToBottom()) term.scrollLines(-1);
    setFollowTail(false);
  });

  /** Keep the hidden xterm field from opening the mobile keyboard when the log is tapped. */
  const onTextareaFocus = () => {
    if (!document.body.classList.contains("layout-mobile")) return;
    term.textarea?.blur();
  };
  term.textarea?.addEventListener("focus", onTextareaFocus);

  return {
    write(text: string) {
      if (!text) return;
      term.write(text, () => {
        if (followTail) term.scrollToBottom();
      });
    },
    reset() {
      setFollowTail(true);
      wasPinned = true;
      term.reset();
    },
    scrollToBottom,
    isPinnedToBottom,
    applyTheme(nextSkin: MudTerminalSkin, contrast = highContrast) {
      skin = nextSkin;
      highContrast = contrast;
      term.options.theme = themeFor(skin, highContrast);
    },
    setFontSize(px: number) {
      const size = Math.max(8, Math.min(32, Math.round(px)));
      if (term.options.fontSize === size) {
        // Fit quietly — do not notify resize listeners (avoids mobile font-fit loops).
        try {
          fitAddon.fit();
        } catch {
          /* mount may have zero size */
        }
        return;
      }
      term.options.fontSize = size;
      fitTerminal();
    },
    getFontSize() {
      return typeof term.options.fontSize === "number" ? term.options.fontSize : 14;
    },
    getDims: dims,
    fit: fitTerminal,
    onResize(fn) {
      resizeListeners.add(fn);
      return () => resizeListeners.delete(fn);
    },
    dispose() {
      document.removeEventListener("keydown", onCopyShortcut, true);
      term.textarea?.removeEventListener("focus", onTextareaFocus);
      scrollSub.dispose();
      detachTouch();
      latestBtn.remove();
      resizeObserver.disconnect();
      resizeListeners.clear();
      term.dispose();
    },
  };
}

/**
 * Touch drag scrolls the buffer. xterm only listens for wheel events, and a finger
 * drag was starting a selection (then the next write jumped back to the tail).
 * `onReadingHistory` runs as soon as the finger moves down the log, before a full line.
 */
function attachTouchScroll(
  term: Terminal,
  mount: HTMLElement,
  onReadingHistory: () => void,
): () => void {
  const host = term.element ?? mount;
  let tracking = false;
  let lastY = 0;
  let accum = 0;
  let gestureDy = 0;
  let velocity = 0;
  let lastT = 0;
  let inertiaRaf = 0;

  function linePx(): number {
    const font = typeof term.options.fontSize === "number" ? term.options.fontSize : 14;
    const lh = typeof term.options.lineHeight === "number" ? term.options.lineHeight : 1;
    return Math.max(8, font * lh);
  }

  function flushAccum(): void {
    const px = linePx();
    const lines = Math.trunc(accum / px);
    if (lines === 0) return;
    term.scrollLines(lines);
    accum -= lines * px;
  }

  function stopInertia(): void {
    if (inertiaRaf) cancelAnimationFrame(inertiaRaf);
    inertiaRaf = 0;
  }

  function onStart(e: TouchEvent): void {
    if (e.touches.length !== 1) {
      tracking = false;
      return;
    }
    const touch = e.touches[0];
    if (!touch || (e.target instanceof Element && e.target.closest(".scrollbar, .log-latest"))) {
      tracking = false;
      return;
    }
    stopInertia();
    tracking = true;
    lastY = touch.clientY;
    accum = 0;
    gestureDy = 0;
    velocity = 0;
    lastT = e.timeStamp;
  }

  function onMove(e: TouchEvent): void {
    if (!tracking || e.touches.length !== 1) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dy = lastY - touch.clientY;
    const dt = Math.max(8, e.timeStamp - lastT);
    lastY = touch.clientY;
    lastT = e.timeStamp;
    gestureDy += dy;
    accum += dy;
    velocity = dy / dt;
    if (Math.abs(gestureDy) < 8) return;
    if (gestureDy < -8) onReadingHistory();
    if (e.cancelable) e.preventDefault();
    flushAccum();
  }

  function onEnd(): void {
    if (!tracking) return;
    tracking = false;
    let v = velocity;
    if (Math.abs(v) < 0.05) return;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = now - prev;
      prev = now;
      v *= Math.exp(-dt / 160);
      if (Math.abs(v) < 0.02) return;
      const buf = term.buffer.active;
      if (v > 0 && buf.viewportY >= buf.baseY) return;
      if (v < 0 && buf.viewportY <= 0) return;
      accum += v * dt;
      flushAccum();
      inertiaRaf = requestAnimationFrame(step);
    };
    inertiaRaf = requestAnimationFrame(step);
  }

  host.addEventListener("touchstart", onStart, { passive: true });
  host.addEventListener("touchmove", onMove, { passive: false });
  host.addEventListener("touchend", onEnd);
  host.addEventListener("touchcancel", onEnd);

  return () => {
    stopInertia();
    host.removeEventListener("touchstart", onStart);
    host.removeEventListener("touchmove", onMove);
    host.removeEventListener("touchend", onEnd);
    host.removeEventListener("touchcancel", onEnd);
  };
}
