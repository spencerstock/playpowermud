const GUIDE_LS = "playpowermud-seen-guide";

export function hasSeenFirstRunGuide(storage: Pick<Storage, "getItem"> | null = safeStorage()): boolean {
  try {
    return storage?.getItem(GUIDE_LS) === "1";
  } catch {
    return false;
  }
}

export function markFirstRunGuideSeen(storage: Pick<Storage, "setItem"> | null = safeStorage()): void {
  try {
    storage?.setItem(GUIDE_LS, "1");
  } catch {
    /* ignore */
  }
}

export function showFirstRunGuide(opts: {
  onApplyColors: () => void;
  onDismiss: () => void;
  beginnerHref?: string;
}): { close: () => void } {
  const backdrop = document.createElement("div");
  backdrop.className = "client-dialog-backdrop first-run-guide-backdrop";
  backdrop.setAttribute("role", "presentation");

  const dialog = document.createElement("div");
  dialog.className = "client-dialog first-run-guide";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "first-run-title");

  dialog.innerHTML = `
    <div class="client-dialog-head">
      <h2 class="client-dialog-title" id="first-run-title">Welcome to playpowermud</h2>
      <button type="button" class="client-dialog-close" title="Close" data-close>×</button>
    </div>
    <div class="first-run-body">
      <ol class="first-run-steps">
        <li><strong>Log in</strong> — type your character name, then your password when asked. The password field hides what you type.</li>
        <li><strong>Colors</strong> — PowerMUD’s <code>eset</code> colors show in the terminal. Use recommended high-contrast colors if text is hard to read.</li>
        <li><strong>Beginner guide</strong> — the wiki covers creating a character, basic commands, and early quests.</li>
      </ol>
      <div class="first-run-actions">
        <button type="button" class="hotkey-add-btn" data-colors>Use recommended colors</button>
        <a class="header-wiki-link first-run-wiki" href="${opts.beginnerHref ?? "/wiki/guidebook/"}" target="_blank" rel="noopener noreferrer">Open beginner guide</a>
        <button type="button" data-close>Got it</button>
      </div>
      <p class="client-dialog-sub">Settings stay in this browser only. Nothing is uploaded.</p>
    </div>
  `;

  backdrop.append(dialog);
  document.body.append(backdrop);
  document.body.classList.add("client-dialog-open");

  function close(): void {
    backdrop.remove();
    document.body.classList.remove("client-dialog-open");
    markFirstRunGuideSeen();
    opts.onDismiss();
  }

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  dialog.querySelectorAll("[data-close]").forEach((n) => n.addEventListener("click", () => close()));
  dialog.querySelector("[data-colors]")?.addEventListener("click", () => {
    opts.onApplyColors();
  });

  return { close };
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
