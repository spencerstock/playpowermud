import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_ALERTS, fireAlert, resetAlertThrottle, type AlertSettings } from "./alerts.js";

test("fireAlert respects off-by-default channels", () => {
  resetAlertThrottle();
  let sounds = 0;
  const settings: AlertSettings = {
    ...DEFAULT_ALERTS,
    tell: { notify: false, sound: true, vibrate: false },
  };
  fireAlert("tell", { title: "t", body: "b", force: true }, {
    settings,
    sound: () => {
      sounds++;
    },
  });
  assert.equal(sounds, 1);
  fireAlert("tell", { title: "t", body: "b", force: true }, {
    settings: DEFAULT_ALERTS,
    sound: () => {
      sounds++;
    },
  });
  assert.equal(sounds, 1);
});
