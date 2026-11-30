import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { act, createElement as h, useState } from "react";

import {
  defineTheme,
  defineThemeSpec,
  ThemeButton,
  ThemeIcon,
  ThemeProvider,
  ThemeSpinner,
  ThemeTooltip,
  useMotionTokens,
  useTheme,
} from "../../src/react/theme/index.tsx";
import { render, renderHook } from "../support/render.ts";

const spec = defineThemeSpec("sample");
const entry = defineTheme(spec, {
  slots: { root: "rounded-xl" },
  styles: { root: { zIndex: 5 } },
});

describe("theme", () => {
  test("a spec only carries its id", () => {
    assert.deepEqual({ ...spec }, { id: "sample" });
    assert.ok(Object.isFrozen(spec));
  });

  test("defineTheme binds a config to a spec id", () => {
    assert.equal(entry.id, "sample");
    assert.equal(entry.config.slots.root, "rounded-xl");
  });

  test("useTheme resolves slots and styles from the provider", async () => {
    const { result } = await renderHook(() => useTheme(spec), {
      wrapper: ({ children }) =>
        h(ThemeProvider, { themes: [entry] }, children),
    });

    assert.equal(result.current.slots.root, "rounded-xl");
    assert.deepEqual(result.current.styles.root, { zIndex: 5 });
  });

  test("styles default to an empty object", async () => {
    const bare = defineTheme(spec, { slots: { root: "x" } });
    const { result } = await renderHook(() => useTheme(spec), {
      wrapper: ({ children }) => h(ThemeProvider, { themes: [bare] }, children),
    });

    assert.deepEqual(result.current.styles, {});
  });

  test("a missing theme fails loudly and names the file to add", async () => {
    function Probe() {
      useTheme(spec);
      return null;
    }
    const originalError = console.error;
    console.error = () => {};
    try {
      await assert.rejects(
        render(h(ThemeProvider, { themes: [] as any[] }, h(Probe))),
        /Theme "sample" is missing[\s\S]*config\//,
      );
    } finally {
      console.error = originalError;
    }
  });
});

describe("theme provider identity", () => {
  test("theme provider keeps its context value stable across parent renders", async () => {
    let renders = 0;
    let bump: () => void = () => {};
    const themes = [entry];

    function Consumer() {
      useTheme(spec);
      renders += 1;
      return null;
    }
    const child = h(Consumer);

    function Parent() {
      const [, setTick] = useState(0);
      bump = () => setTick((tick) => tick + 1);
      return h(ThemeProvider, { themes }, child);
    }

    await render(h(Parent));
    for (let i = 0; i < 3; i += 1) await act(async () => bump());

    assert.equal(renders, 1);
  });

  test("motion provider keeps its context value stable across parent renders", async () => {
    let renders = 0;
    let bump: () => void = () => {};
    const themes = [entry];

    function Consumer() {
      useMotionTokens();
      renders += 1;
      return null;
    }
    const child = h(Consumer);

    function Parent() {
      const [, setTick] = useState(0);
      bump = () => setTick((tick) => tick + 1);
      return h(ThemeProvider, { themes }, child);
    }

    await render(h(Parent));
    for (let i = 0; i < 3; i += 1) await act(async () => bump());

    assert.equal(renders, 1);
  });
});

describe("theme components", () => {
  const draw = () =>
    h(
      "div",
      null,
      h(ThemeButton, { className: "b" }, "Go"),
      h(ThemeIcon, { icon: "close", size: 16 }),
      h(ThemeIcon, { icon: "app:star" }),
      h(ThemeSpinner),
      h(ThemeTooltip, { text: "Tip" }, h("span", null, "t")),
    );

  test("without an app's components a module draws plain HTML only", async () => {
    const view = await render(h(ThemeProvider, { themes: [] }, draw()));
    assert.equal(
      view.container.innerHTML,
      '<div><button type="button" class="b">Go</button><span>t</span></div>',
    );
    await view.unmount();
  });

  test("modules draw with the app's components and its icon names", async () => {
    const Icon = ({ icon, size }: { icon: string; size?: number }) =>
      h("i", { "data-icon": icon, "data-size": size });
    const Spinner = () => h("b", null, "…");
    const Tooltip = ({
      children,
      text,
    }: {
      children: ReturnType<typeof h>;
      text?: unknown;
    }) => h("em", { title: String(text) }, children);
    const view = await render(
      h(
        ThemeProvider,
        {
          components: { Icon, Spinner, Tooltip },
          icons: { close: "app:close" },
          themes: [],
        },
        // A nested provider keeps what it does not set.
        h(
          ThemeProvider,
          { icons: { danger: "app:danger" }, themes: [] },
          draw(),
        ),
      ),
    );
    assert.equal(
      view.container.innerHTML,
      '<div><button type="button" class="b">Go</button>' +
        '<i data-icon="app:close" data-size="16"></i>' +
        '<i data-icon="app:star"></i><b>…</b>' +
        '<em title="Tip"><span>t</span></em></div>',
    );
    await view.unmount();
  });
});
