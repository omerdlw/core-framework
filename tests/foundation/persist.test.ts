import "../support/dom.ts";

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  cookieStorage,
  createPreferencesStore,
  definePreferences,
  localStorageAdapter,
  memoryStorage,
  readCookie,
  readPreferences,
  serializeCookie,
} from "../../src/foundation/persist/index.ts";
import { setReportSink } from "../../src/foundation/utils/index.ts";

interface Settings {
  animations: boolean;
  density: "comfortable" | "compact";
}

const DEFAULTS: Settings = { animations: true, density: "comfortable" };

const stored = (data: unknown, version = 1) =>
  JSON.stringify({ d: data, v: version });

describe("definePreferences", () => {
  const settings = definePreferences<Settings>({
    defaults: DEFAULTS,
    key: "settings",
    storage: "memory",
  });

  test("missing or broken values fall back to the defaults", () => {
    const reports: unknown[] = [];
    const restore = setReportSink((...args: unknown[]) => reports.push(args));
    try {
      assert.equal(settings.parse(null), settings.defaults);
      assert.equal(settings.parse("{"), settings.defaults);
      assert.equal(
        settings.parse(JSON.stringify({ animations: false })),
        settings.defaults,
      );
      assert.equal(reports.length, 0);
    } finally {
      restore();
    }
  });

  test("values saved before preferences existed reach migrate as version 0", () => {
    const legacy = definePreferences<{ region: string }>({
      defaults: { region: "US" },
      key: "guffin:watch-region",
      migrate: (value, version) =>
        version === 0 && typeof value === "string" ? { region: value } : null,
    });
    assert.deepEqual(legacy.parse("TR"), { region: "TR" });
    assert.deepEqual(legacy.parse(stored({ region: "DE" })), { region: "DE" });
    const throwing = definePreferences<{ region: string }>({
      defaults: { region: "US" },
      key: "broken",
      migrate: () => {
        throw new Error("bad");
      },
    });
    const reports: unknown[] = [];
    const restore = setReportSink((...args: unknown[]) => reports.push(args));
    try {
      assert.equal(throwing.parse("x"), throwing.defaults);
      assert.equal(reports.length, 1);
    } finally {
      restore();
    }
  });

  test("stored values are merged over the defaults", () => {
    assert.deepEqual(settings.parse(stored({ animations: false })), {
      animations: false,
      density: "comfortable",
    });
    assert.equal(
      settings.serialize({ animations: false, density: "compact" }),
      stored({ animations: false, density: "compact" }),
    );
  });

  test("older versions are migrated or dropped, and validate can reject", () => {
    const migrated = definePreferences<Settings>({
      defaults: DEFAULTS,
      key: "settings",
      migrate: (value, version) =>
        version === 1
          ? {
              density: (value as { dense?: boolean }).dense
                ? "compact"
                : "comfortable",
            }
          : null,
      validate: (value) =>
        (value as Settings).density === "compact" ||
        (value as Settings).density === "comfortable"
          ? (value as Settings)
          : null,
      version: 2,
    });
    assert.deepEqual(migrated.parse(stored({ dense: true }, 1)), {
      animations: true,
      density: "compact",
    });
    assert.equal(migrated.parse(stored({}, 0)), migrated.defaults);
    assert.equal(
      migrated.parse(stored({ density: "huge" }, 2)),
      migrated.defaults,
    );
    const strict = definePreferences<Settings>({
      defaults: DEFAULTS,
      key: "s",
      version: 2,
    });
    assert.equal(
      strict.parse(stored({ animations: false }, 1)),
      strict.defaults,
    );
  });
});

describe("preferences store", () => {
  const settings = definePreferences<Settings>({
    defaults: DEFAULTS,
    key: "settings",
  });

  test("updates are saved and reset clears the stored value", () => {
    const storage = memoryStorage();
    const store = createPreferencesStore(settings, { storage });
    assert.equal(store.getSnapshot(), settings.defaults);
    assert.equal(store.update({ density: "compact" }), true);
    assert.equal(store.update({ density: "compact" }), false);
    assert.deepEqual(JSON.parse(storage.get("settings")!), {
      d: { animations: true, density: "compact" },
      v: 1,
    });
    store.update((current) => ({ ...current, animations: false }));
    assert.equal(store.getSnapshot().animations, false);
    store.reset();
    assert.equal(storage.get("settings"), null);
    assert.equal(store.getSnapshot(), settings.defaults);
  });

  test("the server snapshot is the given initial value; the client reads storage", () => {
    const storage = memoryStorage({ settings: stored({ animations: false }) });
    const initial = { animations: true, density: "compact" as const };
    const store = createPreferencesStore(settings, { initial, storage });
    assert.equal(store.getServerSnapshot?.(), initial);
    assert.deepEqual(store.getSnapshot(), {
      animations: false,
      density: "comfortable",
    });
  });

  test("stores on the same storage follow each other while watched", () => {
    const storage = memoryStorage();
    const first = createPreferencesStore(settings, { storage });
    const second = createPreferencesStore(settings, { storage });
    assert.equal(second.getSnapshot(), settings.defaults);
    let heard = 0;
    const stop = second.subscribe(() => {
      heard += 1;
    });
    first.update({ density: "compact" });
    assert.equal(second.getSnapshot().density, "compact");
    assert.equal(heard, 1);
    second.update({ animations: false });
    assert.equal(heard, 2);
    stop();
  });

  test("readPreferences parses a raw cookie value on the server", () => {
    assert.deepEqual(
      readPreferences(settings, stored({ density: "compact" })),
      { animations: true, density: "compact" },
    );
    assert.equal(readPreferences(settings, undefined), settings.defaults);
  });
});

describe("storage adapters", () => {
  test("cookies are read from headers, requests and strings", () => {
    const header = "a=1; prefs=%7B%22x%22%3A1%7D; b=2";
    assert.equal(readCookie(header, "prefs"), '{"x":1}');
    assert.equal(readCookie(new Headers({ cookie: header }), "b"), "2");
    assert.equal(
      readCookie(
        new Request("https://app.test", { headers: { cookie: header } }),
        "a",
      ),
      "1",
    );
    assert.equal(readCookie(header, "missing"), null);
    assert.equal(readCookie(null, "a"), null);
  });

  test("cookies are written with safe defaults", () => {
    assert.equal(
      serializeCookie("prefs", "a b", { maxAgeDays: 1 }),
      "prefs=a%20b; Path=/; Max-Age=86400; SameSite=Lax",
    );
    assert.equal(
      serializeCookie("p", "1", { sameSite: "none" }).endsWith(
        "SameSite=None; Secure",
      ),
      true,
    );
    const cookies = cookieStorage();
    cookies.set("theme-pref", "dark");
    assert.equal(cookies.get("theme-pref"), "dark");
    cookies.remove("theme-pref");
    assert.equal(cookies.get("theme-pref"), null);
  });

  test("localStorage changes from other tabs reach watchers", () => {
    const local = localStorageAdapter();
    local.set("tabbed", "1");
    assert.equal(local.get("tabbed"), "1");
    let heard = 0;
    const stop = local.watch!("tabbed", () => {
      heard += 1;
    });
    window.dispatchEvent(new window.StorageEvent("storage", { key: "tabbed" }));
    window.dispatchEvent(new window.StorageEvent("storage", { key: "other" }));
    stop();
    assert.equal(heard, 1);
    local.remove("tabbed");
    assert.equal(local.get("tabbed"), null);
  });
});
