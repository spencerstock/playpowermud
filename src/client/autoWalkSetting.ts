export const AUTO_WALK_LS = "playpowermud-auto-walk";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function storageRef(s?: StorageLike): StorageLike | null {
  if (s) return s;
  return typeof localStorage === "undefined" ? null : localStorage;
}

/**
 * Opt-in auto-walk for `/to` routes. Default **off**.
 * When enabled, a Walk control (or `/to` with walk) sends one mapped step at a time.
 * Players remain responsible for following PowerMUD's rules on automation.
 */
export function autoWalkEnabled(s?: StorageLike): boolean {
  const storage = storageRef(s);
  if (!storage) return false;
  const v = storage.getItem(AUTO_WALK_LS);
  if (v === null) return false;
  const t = v.trim().toLowerCase();
  return t === "1" || t === "on" || t === "true" || t === "yes";
}

export function setAutoWalkEnabled(on: boolean, s?: StorageLike): void {
  const storage = storageRef(s);
  if (!storage) return;
  storage.setItem(AUTO_WALK_LS, on ? "1" : "0");
}
