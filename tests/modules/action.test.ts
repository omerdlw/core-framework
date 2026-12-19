import "../support/dom.ts";

import { MotionGlobalConfig } from "motion/react";
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { act, createElement as h, type ReactNode, useState } from "react";

import { ModuleHost } from "../../src/core/kernel/index.ts";
import { setReportSink } from "../../src/foundation/utils/index.ts";
import { actionTheme } from "../../src/modules/action/constants.ts";
import { createActionRuntime } from "../../src/modules/action/context.tsx";
import { defineAction } from "../../src/modules/action/define.ts";
import {
  useActionEntries,
  useActionPalette,
  useActions,
} from "../../src/modules/action/hooks.ts";
import { actionModule } from "../../src/modules/action/module.tsx";
import {
  configureActions,
  getActionSettings,
} from "../../src/modules/action/settings.ts";
import { handleActionKey } from "../../src/modules/action/shortcuts.ts";
import {
  formatShortcut,
  searchEntries,
  toEntry,
} from "../../src/modules/action/state.ts";
import type {
  ActionConfig,
  ActionRunContext,
} from "../../src/modules/action/types.ts";
import { contextMenuTheme } from "../../src/modules/context-menu/constants.ts";
import { contextMenuModule } from "../../src/modules/context-menu/module.tsx";
import { useActionCommands } from "../../src/modules/dock/commands/actions.ts";
import { defineTheme, ThemeProvider } from "../../src/react/theme/index.tsx";
import { contextMenuMotion } from "../support/motion/context-menu.ts";
import { render } from "../support/render.ts";

const flush = () => act(async () => {});

function entry(config: Partial<ActionConfig> & { id: string }) {
  const full: ActionConfig = { label: config.id, run: () => {}, ...config };
  return toEntry(() => full);
}

function key(init: KeyboardEventInit & { key: string }, target?: Element) {
  const event = new window.KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  (target ?? document.body).dispatchEvent(event);
  return event;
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

function counterPage(runs: number[], seen: Record<string, unknown>) {
  return function CounterPage() {
    const [count, setCount] = useState(0);
    seen.bump = () => setCount((value) => value + 1);
    useActions([
      { id: "count", label: "Count", run: () => void runs.push(count) },
      false,
    ]);
    return null;
  };
}

const ACTION_THEME = defineTheme(actionTheme, {
  slots: {
    backdrop: "backdrop",
    empty: "empty",
    group: "group",
    input: "input",
    item: "item",
    itemDescription: "description",
    itemIcon: "icon",
    itemLabel: "label",
    itemShortcut: "shortcut",
    itemText: "text",
    list: "list",
    palette: "palette",
    search: "search",
  },
});

function Host({
  children,
  modules = [actionModule],
}: {
  children?: ReactNode;
  modules?: Parameters<typeof ModuleHost>[0]["modules"];
}) {
  return h(
    ThemeProvider,
    {
      themes: [
        ACTION_THEME,
        defineTheme(contextMenuTheme, {
          motion: contextMenuMotion,
          slots: {},
        }),
      ],
    },
    h(ModuleHost, { modules }, children),
  );
}

describe("defineAction", () => {
  test("shows in the palette by default and derives variants", () => {
    const add = defineAction({ id: "list.add", label: "Add", run: () => {} });
    assert.deepEqual(add.in, ["palette"]);
    assert.ok(Object.isFrozen(add));
    const docked = add.with({ in: ["dock"], label: "Add to list" });
    assert.deepEqual(docked.in, ["dock"]);
    assert.equal(docked.label, "Add to list");
    assert.equal(add.label, "Add");
  });
});

describe("action runtime", () => {
  test("the latest registration of an id wins until it is removed", () => {
    const runtime = createActionRuntime();
    const first = entry({ id: "a", label: "First" });
    const second = entry({ id: "a", label: "Second" });
    const late = entry({ id: "b", order: -1 });
    const stopFirst = runtime.actions.register([first]);
    const stopSecond = runtime.actions.register([second, late]);
    assert.deepEqual(
      runtime.store.getSnapshot().entries.map((item) => item.label),
      ["b", "Second"],
    );
    stopSecond();
    assert.deepEqual(
      runtime.store.getSnapshot().entries.map((item) => item.label),
      ["First"],
    );
    stopFirst();
    assert.equal(runtime.store.getSnapshot().entries.length, 0);
  });

  test("run passes the source and skips hidden or disabled actions", async () => {
    const runtime = createActionRuntime();
    const seen: ActionRunContext[] = [];
    runtime.actions.register([
      entry({ id: "go", run: (context) => void seen.push(context) }),
      entry({ enabled: false, id: "off", run: () => seen.push({} as never) }),
      entry({
        id: "hidden",
        run: () => seen.push({} as never),
        when: () => false,
      }),
    ]);
    assert.equal(await runtime.actions.run("go", { source: "palette" }), true);
    assert.equal(await runtime.actions.run("off"), false);
    assert.equal(await runtime.actions.run("hidden"), false);
    assert.equal(await runtime.actions.run("missing"), false);
    assert.deepEqual(seen, [{ event: null, source: "palette" }]);
  });

  test("a failing action is reported and resolves false", async () => {
    const reports: unknown[] = [];
    const restore = setReportSink((...args: unknown[]) => reports.push(args));
    try {
      const runtime = createActionRuntime();
      runtime.actions.register([
        entry({
          id: "boom",
          run: () => Promise.reject(new Error("nope")),
        }),
      ]);
      assert.equal(await runtime.actions.run("boom"), false);
      assert.equal(reports.length, 1);
    } finally {
      restore();
    }
  });

  test("the palette opens, closes and toggles", () => {
    const runtime = createActionRuntime();
    runtime.actions.openPalette();
    assert.equal(runtime.store.getSnapshot().paletteOpen, true);
    runtime.actions.togglePalette();
    assert.equal(runtime.store.getSnapshot().paletteOpen, false);
  });
});

describe("action search and shortcuts", () => {
  test("label matches rank above details and fuzzy matches", () => {
    const entries = [
      entry({ id: "fuzzy", label: "Open settings" }),
      entry({ id: "detail", keywords: ["list"], label: "Bookmark" }),
      entry({ id: "word", label: "Clear list" }),
      entry({ id: "prefix", label: "List view" }),
      entry({ id: "none", label: "Logout" }),
    ];
    assert.deepEqual(
      searchEntries(entries, "list").map((item) => item.id),
      ["prefix", "word", "detail"],
    );
    assert.deepEqual(
      searchEntries(entries, "opst").map((item) => item.id),
      ["fuzzy"],
    );
    assert.equal(searchEntries(entries, "").length, 5);
  });

  test("shortcuts are shown for the platform", () => {
    assert.equal(formatShortcut("mod+shift+k", true), "⌘⇧K");
    assert.equal(formatShortcut("mod+shift+k", false), "Ctrl+Shift+K");
    assert.equal(formatShortcut("l", true), "L");
  });

  test("keys run actions, open the palette and stay out of text fields", async () => {
    const runtime = createActionRuntime();
    const runs: string[] = [];
    runtime.actions.register([
      entry({ id: "add", run: () => void runs.push("add"), shortcut: "l" }),
      entry({
        id: "save",
        run: () => void runs.push("save"),
        shortcut: "mod+s",
      }),
    ]);
    const input = document.createElement("input");
    document.body.appendChild(input);
    try {
      const press = (
        init: KeyboardEventInit & { key: string },
        target?: Element,
      ) => {
        const event = new window.KeyboardEvent("keydown", {
          cancelable: true,
          ...init,
        });
        Object.defineProperty(event, "target", {
          value: target ?? document.body,
        });
        return handleActionKey(runtime, event);
      };
      assert.equal(press({ key: "l" }), true);
      assert.equal(press({ key: "l" }, input), false);
      assert.equal(press({ ctrlKey: true, key: "s" }, input), true);
      await flush();
      assert.deepEqual(runs, ["add", "save"]);

      assert.equal(press({ ctrlKey: true, key: "k" }, input), true);
      assert.equal(runtime.store.getSnapshot().paletteOpen, true);
      assert.equal(press({ key: "l" }), false);
    } finally {
      input.remove();
    }
  });

  test("configureActions can turn the palette shortcut off", () => {
    const restore = configureActions({ paletteShortcut: null });
    try {
      const runtime = createActionRuntime();
      const event = new window.KeyboardEvent("keydown", {
        cancelable: true,
        ctrlKey: true,
        key: "k",
      });
      assert.equal(handleActionKey(runtime, event), false);
    } finally {
      restore();
    }
    assert.equal(getActionSettings().paletteShortcut, "mod+k");
  });
});

describe("useActions", () => {
  test("registers while mounted and runs the latest closure", async () => {
    const runs: number[] = [];
    const seen: Record<string, any> = {};
    const Page = counterPage(runs, seen);
    const Reader = probe(useActionEntries, seen, "entries");
    const tree = (show: boolean) =>
      h(Host, null, show ? h(Page) : null, h(Reader));
    const view = await render(tree(true));
    const registered = seen.entries;
    assert.equal(registered.length, 1);
    await act(async () => seen.bump());
    assert.equal(
      seen.entries,
      registered,
      "no re-registration for a new closure",
    );
    await act(async () => {
      await registered[0].run({ source: "call" });
    });
    assert.deepEqual(runs, [1]);
    await view.rerender(tree(false));
    assert.equal(seen.entries.length, 0);
  });

  test("the palette filters, moves past disabled rows and runs on Enter", async () => {
    const runs: string[] = [];
    const seen: Record<string, any> = {};
    function Page() {
      useActions([
        {
          id: "add",
          label: "Add to list",
          run: () => void runs.push("add"),
          shortcut: "l",
        },
        {
          enabled: false,
          id: "archive",
          label: "Archive list",
          run: () => void runs.push("archive"),
        },
        {
          group: "View",
          id: "share",
          label: "Share list",
          run: () => void runs.push("share"),
        },
        { id: "docked", in: ["dock"], label: "Dock only", run: () => {} },
      ]);
      return null;
    }
    const Palette = probe(useActionPalette, seen, "palette");
    await render(h(Host, null, h(Page), h(Palette)));
    await act(async () => {
      key({ ctrlKey: true, key: "k" });
    });
    await flush();
    const input = document.querySelector<HTMLInputElement>(
      "input[role=combobox]",
    );
    assert.ok(input);
    assert.equal(document.activeElement, input);
    const labels = () =>
      [...document.querySelectorAll("[role=option] .label")].map(
        (node) => node.textContent,
      );
    assert.deepEqual(labels(), ["Add to list", "Archive list", "Share list"]);
    assert.equal(document.querySelector(".group")?.textContent, "View");
    assert.equal(
      document.querySelector("[role=option] .shortcut")?.textContent,
      "L",
    );

    await act(async () => {
      input.dispatchEvent(
        new window.KeyboardEvent("keydown", {
          bubbles: true,
          key: "ArrowDown",
        }),
      );
    });
    const active = document.querySelector(
      "[role=option][data-active=true] .label",
    );
    assert.equal(active?.textContent, "Share list");

    await act(async () => {
      input.dispatchEvent(
        new window.KeyboardEvent("keydown", { bubbles: true, key: "Enter" }),
      );
    });
    await flush();
    assert.deepEqual(runs, ["share"]);
    assert.equal(seen.palette.isOpen, false);
    assert.equal(document.querySelector("[role=dialog]"), null);
  });

  test("the palette shows the empty text when nothing matches", async () => {
    function Page() {
      useActions([{ id: "add", label: "Add", run: () => {} }]);
      return null;
    }
    await render(h(Host, null, h(Page)));
    await act(async () => {
      key({ ctrlKey: true, key: "k" });
    });
    const input = document.querySelector<HTMLInputElement>(
      "input[role=combobox]",
    )!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )!.set!;
      setter.call(input, "zzz");
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
    assert.equal(
      document.querySelector(".empty")?.textContent,
      "No matching actions",
    );
    await act(async () => {
      input.dispatchEvent(
        new window.KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
      );
    });
    await flush();
    assert.equal(document.querySelector("[role=dialog]"), null);
  });
});

describe("action surfaces", () => {
  before(() => {
    MotionGlobalConfig.skipAnimations = true;
  });
  after(() => {
    MotionGlobalConfig.skipAnimations = false;
  });

  test("dock actions become dock commands after the page's own", async () => {
    const runs: string[] = [];
    const seen: Record<string, any> = {};
    const own = [{ key: "own", tooltip: "Own" }];
    function Page() {
      useActions([
        {
          icon: "plus",
          id: "add",
          in: ["dock"],
          label: "Add",
          run: (context) => void runs.push(context.source),
          shortcut: "l",
        },
        { id: "palette-only", label: "Palette", run: () => {} },
      ]);
      return null;
    }
    const useOwnCommands = () => useActionCommands(own);
    const Commands = probe(useOwnCommands, seen, "commands");
    await render(h(Host, null, h(Page), h(Commands)));
    assert.deepEqual(
      seen.commands.map((command: any) => [command.key, command.tooltip]),
      [
        ["own", "Own"],
        ["action:add", "Add (L)"],
      ],
    );
    await act(async () => {
      seen.commands[1].onClick();
    });
    assert.deepEqual(runs, ["dock"]);
  });

  test("without the action module the dock keeps its own commands", async () => {
    const seen: Record<string, any> = {};
    const own = [{ key: "own" }];
    const useOwnCommands = () => useActionCommands(own);
    const Commands = probe(useOwnCommands, seen, "commands");
    await render(h(ModuleHost, { modules: [] }, h(Commands)));
    assert.equal(seen.commands, own);
  });

  test("menu actions open a context menu even when no menu is registered", async () => {
    const runs: string[] = [];
    function Page() {
      useActions([
        {
          id: "add",
          in: ["menu"],
          label: "Add to list",
          run: (context) => void runs.push(context.source),
        },
        { id: "quiet", label: "Palette only", run: () => {} },
      ]);
      return null;
    }
    await render(
      h(Host, { modules: [actionModule, contextMenuModule] }, h(Page)),
    );
    const target = document.createElement("div");
    document.body.appendChild(target);
    await act(async () => {
      target.dispatchEvent(
        new window.MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 4,
          clientY: 4,
        }),
      );
    });
    await flush();
    const item = [...document.querySelectorAll("button")].find((button) =>
      button.textContent?.includes("Add to list"),
    );
    assert.ok(item, "the action shows in the menu");
    assert.equal(document.body.textContent?.includes("Palette only"), false);
    await act(async () => {
      item.click();
    });
    await flush();
    assert.deepEqual(runs, ["menu"]);
  });
});
