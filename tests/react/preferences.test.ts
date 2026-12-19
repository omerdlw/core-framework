import "../support/dom.ts";

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { act, createElement as h } from "react";
import { renderToString } from "react-dom/server";

import {
  definePreferences,
  memoryStorage,
} from "../../src/foundation/persist/index.ts";
import {
  PreferencesProvider,
  usePreference,
  usePreferences,
} from "../../src/react/preferences/index.tsx";
import { render } from "../support/render.ts";

interface Settings {
  animations: boolean;
  density: string;
}

function probe<T>(
  useValue: () => T,
  seen: Record<string, unknown>,
  name: string,
) {
  return function Probe() {
    seen[name] = useValue();
    return null;
  };
}

describe("preferences hooks", () => {
  test("without a provider a shared store keeps the value across readers", async () => {
    const storage = memoryStorage();
    const settings = definePreferences<Settings>({
      defaults: { animations: true, density: "comfortable" },
      key: "shared-settings",
      storage,
    });
    const seen: Record<string, any> = {};
    const usePrefs = () => usePreferences(settings);
    const useDensity = () => usePreference(settings, (value) => value.density);
    await render(
      h(
        "div",
        null,
        h(probe(usePrefs, seen, "prefs")),
        h(probe(useDensity, seen, "density")),
      ),
    );
    assert.equal(seen.prefs[0].animations, true);
    await act(async () => {
      seen.prefs[1]({ density: "compact" });
    });
    assert.equal(seen.density, "compact");
    assert.ok(storage.get("shared-settings")?.includes("compact"));
    await act(async () => {
      seen.prefs[2]();
    });
    assert.equal(seen.density, "comfortable");
  });

  test("a provider's initial value renders on the server without flicker", () => {
    const settings = definePreferences<Settings>({
      defaults: { animations: true, density: "comfortable" },
      key: "ssr-settings",
      storage: memoryStorage(),
    });
    function Density() {
      return h(
        "span",
        null,
        usePreference(settings, (value) => value.density),
      );
    }
    const html = renderToString(
      h(
        PreferencesProvider<Settings>,
        {
          initial: { animations: false, density: "compact" },
          preferences: settings,
        },
        h(Density),
      ),
    );
    assert.equal(html, "<span>compact</span>");
  });

  test("a provider store and the shared store stay in sync through storage", async () => {
    const storage = memoryStorage();
    const settings = definePreferences<Settings>({
      defaults: { animations: true, density: "comfortable" },
      key: "provided-settings",
      storage,
    });
    const seen: Record<string, any> = {};
    const usePrefs = () => usePreferences(settings);
    await render(
      h(
        PreferencesProvider<Settings>,
        { preferences: settings },
        h(probe(usePrefs, seen, "inner")),
      ),
    );
    await render(h(probe(usePrefs, seen, "outer")));
    await act(async () => {
      seen.inner[1]({ animations: false });
    });
    assert.equal(seen.inner[0].animations, false);
    assert.equal(seen.outer[0].animations, false);
  });
});
