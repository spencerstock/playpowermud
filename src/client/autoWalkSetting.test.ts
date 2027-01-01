import assert from "node:assert/strict";
import { test } from "node:test";
import { autoWalkEnabled, setAutoWalkEnabled } from "./autoWalkSetting.js";

function mem(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear() {
      m.clear();
    },
    getItem(k) {
      return m.has(k) ? m.get(k)! : null;
    },
    key() {
      return null;
    },
    removeItem(k) {
      m.delete(k);
    },
    setItem(k, v) {
      m.set(k, String(v));
    },
  };
}

test("auto-walk defaults off", () => {
  assert.equal(autoWalkEnabled(mem()), false);
});

test("auto-walk toggle", () => {
  const s = mem();
  setAutoWalkEnabled(true, s);
  assert.equal(autoWalkEnabled(s), true);
  setAutoWalkEnabled(false, s);
  assert.equal(autoWalkEnabled(s), false);
});
