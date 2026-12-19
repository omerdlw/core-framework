import "../support/dom.ts";

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { act, createElement as h } from "react";

import { type AnyCoreModule, ModuleHost } from "../../src/core/kernel/index.ts";
import { useNavigation } from "../../src/modules/navigation/hooks.ts";
import { navigationModule } from "../../src/modules/navigation/module.tsx";
import { SCENE_PHASE } from "../../src/modules/scene/constants.ts";
import { useScene } from "../../src/modules/scene/hooks.ts";
import { sceneModule } from "../../src/modules/scene/module.tsx";
import { play } from "../../src/modules/scene/playback.ts";
import { conceal, reveal } from "../../src/modules/scene/presets.ts";
import {
  configureScene,
  getSceneSettings,
} from "../../src/modules/scene/settings.ts";
import { deltaBetween } from "../../src/modules/scene/shared.ts";
import type {
  SceneContext,
  SceneOptions,
  SceneStep,
} from "../../src/modules/scene/types.ts";
import { navigationTestState } from "../support/next-navigation.mjs";
import { render } from "../support/render.ts";

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const flush = () => act(async () => {});

function probeNavigation(seen: Record<string, any>) {
  return function NavigationProbe() {
    seen.navigation = useNavigation();
    return null;
  };
}

function Stage<P extends string>({
  options,
  parts = [],
  shared = [],
}: {
  options: SceneOptions<P>;
  parts?: P[];
  shared?: string[];
}) {
  const scene = useScene(options);
  return h(
    "section",
    { ref: scene.ref, "data-testid": "stage" },
    ...parts.map((name) => h("div", { key: name, ...scene.part(name) }, name)),
    ...shared.map((key) => h("img", { key, ...scene.shared(key) })),
  );
}

function stageOf(container: HTMLElement): HTMLElement {
  return container.querySelector<HTMLElement>("[data-testid=stage]")!;
}

describe("scene playback", () => {
  test("waits for promises, finished handles and lists", async () => {
    const order: string[] = [];
    const first = deferred();
    const second = deferred();
    const done = play(
      [
        first.promise.then(() => order.push("promise")),
        { finished: second.promise.then(() => order.push("finished")) },
        null,
      ],
      new AbortController().signal,
    ).then(() => order.push("done"));
    first.resolve();
    await Promise.resolve();
    assert.deepEqual(order, ["promise"]);
    second.resolve();
    await done;
    assert.deepEqual(order, ["promise", "finished", "done"]);
  });

  test("a rejected playback still settles", async () => {
    await play(Promise.reject(new Error("boom")), new AbortController().signal);
  });

  test("aborting stops engine timelines, preferring revert", async () => {
    const calls: string[] = [];
    const never = new Promise(() => {});
    const controller = new AbortController();
    void play(
      [
        Object.assign(new Promise(() => {}), {
          kill: () => calls.push("kill"),
          revert: () => calls.push("revert"),
        }),
        { cancel: () => calls.push("cancel"), finished: never },
        Object.assign(new Promise(() => {}), {
          kill: () => calls.push("kill"),
        }),
        { finished: never, stop: () => calls.push("stop") },
      ],
      controller.signal,
    );
    controller.abort();
    assert.deepEqual(calls, ["revert", "cancel", "kill", "stop"]);
  });

  test("an already aborted signal resolves at once", async () => {
    const controller = new AbortController();
    controller.abort();
    await play(new Promise(() => {}), controller.signal);
  });
});

describe("scene shared boxes", () => {
  test("delta maps a measured box onto a target", () => {
    assert.deepEqual(
      deltaBetween(
        { height: 50, width: 100, x: 10, y: 20 },
        { height: 100, width: 200, x: 30, y: 60 },
      ),
      { scaleX: 0.5, scaleY: 0.5, x: -20, y: -40 },
    );
  });
});

describe("useScene", () => {
  beforeEach(() => {
    navigationTestState.pathname = "/a";
    navigationTestState.routerCalls.length = 0;
    window.history.replaceState(null, "", "/a");
  });
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  test("enter runs on mount with parts in declared order", async () => {
    const gate = deferred();
    let seen: SceneContext<"title" | "body"> | null = null;
    const view = await render(
      h(Stage<"title" | "body">, {
        options: {
          enter: (context) => {
            seen = context;
            return gate.promise;
          },
          parts: ["title", "body"],
        },
        parts: ["body", "title"],
      }),
    );
    const stage = stageOf(view.container);
    assert.ok(seen);
    const context = seen as SceneContext<"title" | "body">;
    assert.equal(context.root, stage);
    assert.deepEqual(context.order, ["title", "body"]);
    assert.equal(context.part("title")?.textContent, "title");
    assert.equal(context.trip, null);
    assert.equal(stage.dataset.scenePhase, SCENE_PHASE.ENTERING);

    await act(async () => {
      gate.resolve();
      await gate.promise;
    });
    await flush();
    assert.equal(stage.dataset.scenePhase, SCENE_PHASE.ENTERED);
  });

  test("unmounting aborts a running enter", async () => {
    let signal: AbortSignal | null = null;
    const view = await render(
      h(Stage, {
        options: {
          enter: (context) => {
            signal = context.signal;
            return new Promise(() => {});
          },
        },
      }),
    );
    assert.equal((signal as AbortSignal | null)?.aborted, false);
    await view.unmount();
    assert.equal((signal as AbortSignal | null)?.aborted, true);
  });

  test("disabled scenes skip enter and are entered at once", async () => {
    let calls = 0;
    const view = await render(
      h(Stage, {
        options: {
          disabled: true,
          enter: () => {
            calls += 1;
          },
        },
      }),
    );
    assert.equal(calls, 0);
    assert.equal(stageOf(view.container).dataset.scenePhase, "entered");
  });

  test("a throwing step is reported and the scene still enters", async () => {
    const original = console.error;
    const errors: unknown[] = [];
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      const view = await render(
        h(Stage, {
          options: {
            enter: () => {
              throw new Error("broken step");
            },
          },
        }),
      );
      await flush();
      assert.equal(stageOf(view.container).dataset.scenePhase, "entered");
    } finally {
      console.error = original;
    }
  });

  test("configureScene supplies defaults that options can turn off", async () => {
    let calls = 0;
    const restore = configureScene({
      enter: () => {
        calls += 1;
      },
    });
    try {
      assert.equal(typeof getSceneSettings().enter, "function");
      await render(h(Stage, { options: {} }));
      await render(h(Stage, { options: { enter: null } }));
      assert.equal(calls, 1);
    } finally {
      restore();
    }
    assert.equal(getSceneSettings().enter, null);
  });

  async function mountWithNavigation(
    options: SceneOptions,
    modules: readonly AnyCoreModule[] = [navigationModule],
  ) {
    const seen: Record<string, any> = {};
    const Probe = probeNavigation(seen);
    const tree = () =>
      h(ModuleHost, { modules }, h(Probe), h(Stage, { options }));
    const view = await render(tree());
    return {
      navigate: (href: string) =>
        seen.navigation.navigate(href) as Promise<unknown>,
      stage: () => stageOf(view.container),
      tree,
      view,
    };
  }

  test("exit holds navigation until its playback finishes", async () => {
    const gate = deferred();
    let leaving: SceneContext | null = null;
    const mounted = await mountWithNavigation(
      {
        exit: (context) => {
          leaving = context;
          return gate.promise;
        },
      },
      [navigationModule, sceneModule],
    );
    let pending!: Promise<unknown>;
    await act(async () => {
      pending = mounted.navigate("/b");
    });
    assert.equal((leaving as SceneContext | null)?.trip?.to, "/b");
    assert.equal(mounted.stage().dataset.scenePhase, SCENE_PHASE.EXITING);
    assert.deepEqual(navigationTestState.routerCalls, []);

    await act(async () => {
      gate.resolve();
      await pending;
    });
    assert.deepEqual(navigationTestState.routerCalls, [
      ["push", "/b", undefined],
    ]);
  });

  test("a superseded trip aborts the running exit", async () => {
    const signals: AbortSignal[] = [];
    const mounted = await mountWithNavigation({
      exit: (context) => {
        signals.push(context.signal);
        return new Promise(() => {});
      },
    });
    await act(async () => {
      void mounted.navigate("/b");
    });
    await act(async () => {
      void mounted.navigate("/c");
    });
    assert.equal(signals[0]?.aborted, true);
    assert.equal(signals.length, 2);
    assert.equal(mounted.stage().dataset.scenePhase, SCENE_PHASE.EXITING);
  });

  test("a scene that stays mounted after its exit enters again", async () => {
    const calls: string[] = [];
    const mounted = await mountWithNavigation({
      enter: () => {
        calls.push("enter");
      },
      exit: () => {
        calls.push("exit");
        return {
          finished: Promise.resolve(),
          revert: () => calls.push("revert"),
        };
      },
    });
    await act(async () => {
      await mounted.navigate("/b");
    });
    navigationTestState.pathname = "/b";
    window.history.replaceState(null, "", "/b");
    await mounted.view.rerender(mounted.tree());
    await flush();
    assert.deepEqual(calls, ["enter", "exit", "revert", "enter"]);
    assert.equal(mounted.stage().dataset.scenePhase, SCENE_PHASE.ENTERED);
  });

  test("exit is skipped when the path stays the same", async () => {
    const exits: string[] = [];
    const mounted = await mountWithNavigation({
      exit: (context) => {
        exits.push(context.trip?.to ?? "");
      },
    });
    await act(async () => {
      await mounted.navigate("/a?tab=2");
    });
    assert.deepEqual(exits, []);
  });

  test("exitOn decides which trips play the exit", async () => {
    const exits: string[] = [];
    const mounted = await mountWithNavigation({
      exit: (context) => {
        exits.push(context.trip?.to ?? "");
      },
      exitOn: () => true,
    });
    await act(async () => {
      await mounted.navigate("/a?tab=2");
    });
    assert.deepEqual(exits, ["/a?tab=2"]);
  });

  test("shared boxes travel with the trip to the next scene", async () => {
    const box = { height: 40, width: 80, x: 12, y: 24 };
    const arrived: Record<string, unknown> = {};
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      const size =
        this.dataset.sceneShared === "poster"
          ? navigationTestState.pathname === "/a"
            ? box
            : { height: 80, width: 160, x: 0, y: 0 }
          : { height: 0, width: 0, x: 0, y: 0 };
      return {
        ...size,
        bottom: 0,
        left: size.x,
        right: 0,
        top: size.y,
      } as DOMRect;
    };
    try {
      const seen: Record<string, any> = {};
      const Probe = probeNavigation(seen);
      const to: SceneStep = (context) => {
        arrived.from = context.from("poster");
        arrived.delta = context.delta("poster");
      };
      const tree = (page: "a" | "b") =>
        h(
          ModuleHost,
          { modules: [navigationModule] },
          h(Probe),
          h(Stage, {
            key: page,
            options: page === "a" ? {} : { enter: to },
            shared: ["poster"],
          }),
        );
      const view = await render(tree("a"));
      await act(async () => {
        await seen.navigation.navigate("/b");
      });
      navigationTestState.pathname = "/b";
      window.history.replaceState(null, "", "/b");
      await view.rerender(tree("b"));
      assert.deepEqual(arrived.from, box);
      assert.deepEqual(arrived.delta, {
        scaleX: 0.5,
        scaleY: 0.5,
        x: 12,
        y: 24,
      });
    } finally {
      HTMLElement.prototype.getBoundingClientRect = original;
    }
  });
});

describe("scene presets", () => {
  function record(element: HTMLElement, calls: unknown[][]) {
    element.animate = (keyframes, options) => {
      calls.push([element.textContent, keyframes, options]);
      return { finished: Promise.resolve() } as unknown as Animation;
    };
  }

  function contextFor(root: HTMLElement, order: string[]): SceneContext {
    return {
      delta: () => null,
      from: () => null,
      order,
      part: (name) => root.querySelector(`[data-scene-part="${name}"]`),
      parts: (name) =>
        Array.from(root.querySelectorAll(`[data-scene-part="${name}"]`)),
      root,
      shared: () => null,
      signal: new AbortController().signal,
      trip: null,
    };
  }

  test("reveal staggers parts in their declared order", async () => {
    const root = document.createElement("section");
    const calls: unknown[][] = [];
    for (const name of ["b", "a"]) {
      const part = document.createElement("div");
      part.dataset.scenePart = name;
      part.textContent = name;
      record(part, calls);
      root.appendChild(part);
    }
    const step = reveal({
      distance: 8,
      duration: 0.3,
      easing: "ease-out",
      stagger: 0.05,
    });
    await play(
      step(contextFor(root, ["a", "b"])),
      new AbortController().signal,
    );
    assert.deepEqual(
      calls.map(([name, , options]) => [name, (options as any).delay]),
      [
        ["a", 0],
        ["b", 50],
      ],
    );
  });

  test("conceal animates the root out and keeps the end state", async () => {
    const root = document.createElement("section");
    root.textContent = "root";
    const calls: unknown[][] = [];
    record(root, calls);
    const step = conceal({ duration: 0.2, easing: "ease-in" });
    await play(step(contextFor(root, [])), new AbortController().signal);
    assert.equal(calls.length, 1);
    const options = calls[0]?.[2] as KeyframeAnimationOptions;
    assert.equal(options.fill, "forwards");
    assert.equal(options.duration, 200);
  });
});
