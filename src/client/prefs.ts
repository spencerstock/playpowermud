/** Small localStorage helpers shared by QoL settings. */

export function readJsonPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export function writeJsonPref(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / private mode */
  }
}

export function readBoolPref(key: string, fallback = false): boolean {
  const raw = localStorage.getItem(key);
  if (raw == null) return fallback;
  return raw === "1" || raw === "true";
}

export function writeBoolPref(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? "1" : "0");
  } catch {
    /* ignore */
  }
}
