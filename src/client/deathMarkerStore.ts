export type DeathMarker = {
  roomId: string;
  title?: string | null;
  at: string;
  cause?: string | null;
};

const LS_PREFIX = "playpowermud-death-marker:";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function storageRef(s?: StorageLike): StorageLike | null {
  if (s) return s;
  return typeof localStorage === "undefined" ? null : localStorage;
}

function charKey(character: string | null | undefined): string {
  const raw = (character ?? "").trim();
  if (!raw) return "_session";
  return raw.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 64) || "_session";
}

export function deathMarkerKey(character: string | null | undefined): string {
  return LS_PREFIX + charKey(character);
}

export function loadDeathMarker(character: string | null | undefined, s?: StorageLike): DeathMarker | null {
  const storage = storageRef(s);
  if (!storage) return null;
  try {
    const raw = storage.getItem(deathMarkerKey(character));
    if (!raw) return null;
    const v = JSON.parse(raw) as DeathMarker;
    if (!v?.roomId || typeof v.at !== "string") return null;
    return v;
  } catch {
    return null;
  }
}

export function saveDeathMarker(
  character: string | null | undefined,
  marker: DeathMarker,
  s?: StorageLike,
): void {
  const storage = storageRef(s);
  if (!storage) return;
  storage.setItem(deathMarkerKey(character), JSON.stringify(marker));
}

export function clearDeathMarker(character: string | null | undefined, s?: StorageLike): void {
  const storage = storageRef(s);
  if (!storage) return;
  storage.removeItem(deathMarkerKey(character));
}
