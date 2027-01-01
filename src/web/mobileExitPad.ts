/** Tappable buttons for the current room's exits (one movement per tap). */

const COMPASS_ORDER = ["n", "ne", "e", "se", "s", "sw", "w", "nw", "u", "d"] as const;

const COMPASS_LABEL: Record<string, string> = {
  n: "N",
  s: "S",
  e: "E",
  w: "W",
  ne: "NE",
  nw: "NW",
  se: "SE",
  sw: "SW",
  u: "Up",
  d: "Down",
};

export function normalizeExitCommand(exit: string): string {
  return exit.trim().toLowerCase();
}

export function sortExitsForPad(exits: readonly string[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of exits) {
    const e = normalizeExitCommand(raw);
    if (!e || seen.has(e)) continue;
    seen.add(e);
    list.push(e);
  }
  list.sort((a, b) => {
    const ia = COMPASS_ORDER.indexOf(a as (typeof COMPASS_ORDER)[number]);
    const ib = COMPASS_ORDER.indexOf(b as (typeof COMPASS_ORDER)[number]);
    const ra = ia >= 0 ? ia : 100;
    const rb = ib >= 0 ? ib : 100;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });
  return list;
}

export function exitPadLabel(exit: string): string {
  const e = normalizeExitCommand(exit);
  return COMPASS_LABEL[e] ?? exit.trim();
}

export function mountMobileExitPad(opts: {
  mount: HTMLElement;
  onExit: (command: string) => void;
}): { setExits: (exits: readonly string[]) => void; clear: () => void } {
  opts.mount.classList.add("mobile-exit-pad");
  opts.mount.setAttribute("aria-label", "Room exits");

  function render(exits: readonly string[]): void {
    const sorted = sortExitsForPad(exits);
    opts.mount.replaceChildren();
    opts.mount.hidden = sorted.length === 0;
    for (const exit of sorted) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mobile-exit";
      if (COMPASS_LABEL[exit]) btn.classList.add("mobile-exit-compass");
      else btn.classList.add("mobile-exit-named");
      btn.textContent = exitPadLabel(exit);
      btn.title = `Go ${exit}`;
      btn.dataset.exit = exit;
      btn.addEventListener("click", () => opts.onExit(exit));
      opts.mount.append(btn);
    }
  }

  render([]);
  return {
    setExits: render,
    clear: () => render([]),
  };
}
