import "../support/dom.ts";

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { act, createElement as h } from "react";

import { ModuleHost } from "../../src/core/kernel/index.ts";
import { globalEvents } from "../../src/foundation/events/index.ts";
import { setReportSink } from "../../src/foundation/utils/index.ts";
import { createDataClient } from "../../src/modules/data/client.ts";
import { DataProvider } from "../../src/modules/data/context.tsx";
import { defineQuery } from "../../src/modules/data/define.ts";
import { useMutation, useQuery } from "../../src/modules/data/hooks.ts";
import { matchRoute, stableKey } from "../../src/modules/data/keys.ts";
import { dataModule } from "../../src/modules/data/module.tsx";
import { configureData } from "../../src/modules/data/settings.ts";
import { useNavigation } from "../../src/modules/navigation/hooks.ts";
import { navigationModule } from "../../src/modules/navigation/module.tsx";
import { render } from "../support/render.ts";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, reject, resolve };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const flush = () => act(async () => tick());

function clock(start = 1_000) {
  let time = start;
  return {
    advance: (ms: number) => {
      time += ms;
    },
    now: () => time,
  };
}

function counted<P extends Record<string, unknown> | void, T>(
  name: string,
  value: (params: P, call: number) => T,
  extra: Partial<Parameters<typeof defineQuery<P, T>>[0]> = {},
) {
  const calls: P[] = [];
  const query = defineQuery<P, T>({
    load: (params) => {
      calls.push(params);
      return value(params, calls.length);
    },
    name,
    ...extra,
  });
  return { calls, query };
}

function quietReports() {
  const reports: unknown[] = [];
  const restore = setReportSink((...args: unknown[]) => reports.push(args));
  return { reports, restore };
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

function pagerOf(
  seen: Record<string, unknown>,
  query: ReturnType<typeof defineQuery<{ page: number }, string>>,
) {
  return function Pager({ page }: { page: number }) {
    seen.state = useQuery(query, { page }, { keepPrevious: true });
    return null;
  };
}

describe("data keys", () => {
  test("keys ignore property order and undefined values", () => {
    assert.equal(
      stableKey("movie", { b: 2, a: 1, c: undefined }),
      stableKey("movie", { a: 1, b: 2 }),
    );
    assert.equal(stableKey("movies", undefined), "movies");
  });

  test("route patterns read params from the path", () => {
    assert.deepEqual(matchRoute("/movie/:id", "/movie/42?tab=cast"), {
      id: "42",
    });
    assert.deepEqual(matchRoute("/u/:name", "/u/%C3%B6mer"), { name: "ömer" });
    assert.equal(matchRoute("/movie/:id", "/movie"), null);
    assert.equal(matchRoute("/movie/:id", "/series/1"), null);
    assert.deepEqual(
      matchRoute((path) => (path === "/" ? { home: true } : null), "/"),
      { home: true },
    );
  });
});

describe("data client", () => {
  test("concurrent fetches share one request and results are unwrapped", async () => {
    const { calls, query } = counted<{ id: number }, unknown>(
      "movie",
      (params) => Promise.resolve({ data: { id: params.id }, success: true }),
    );
    const client = createDataClient();
    const [first, second] = await Promise.all([
      client.fetch(query, { id: 1 }),
      client.fetch(query, { id: 1 }),
    ]);
    assert.equal(calls.length, 1);
    assert.deepEqual(first.data, { id: 1 });
    assert.equal(second.status, "ready");
    client.dispose();
  });

  test("fresh data is reused until it goes stale", async () => {
    const time = clock();
    const { calls, query } = counted("list", (_, call) => call, {
      staleMs: 100,
    });
    const client = createDataClient({ now: time.now });
    await client.fetch(query, undefined);
    await client.fetch(query, undefined);
    assert.equal(calls.length, 1);
    assert.equal(client.isStale(query, undefined), false);
    time.advance(100);
    assert.equal(client.isStale(query, undefined), true);
    const next = await client.fetch(query, undefined);
    assert.equal(next.data, 2);
    client.dispose();
  });

  test("failures become errors; thrown ones are reported and retried", async () => {
    const { reports, restore } = quietReports();
    try {
      const client = createDataClient();
      const refused = defineQuery({
        load: () => ({ error: "Not allowed", success: false as const }),
        name: "refused",
      });
      const result = await client.fetch(refused, undefined);
      assert.equal(result.status, "error");
      assert.equal(result.error, "Not allowed");
      assert.equal(reports.length, 0);

      let tries = 0;
      const flaky = defineQuery({
        load: () => {
          tries += 1;
          if (tries === 1) throw new Error("offline");
          return "ok";
        },
        name: "flaky",
        retry: 1,
      });
      assert.equal((await client.fetch(flaky, undefined)).data, "ok");
      assert.equal(tries, 2);

      const broken = defineQuery({
        load: () => {
          throw new Error("down");
        },
        name: "broken",
      });
      const failed = await client.fetch(broken, undefined);
      assert.equal(failed.status, "error");
      assert.equal(reports.length, 1);
      client.dispose();
    } finally {
      restore();
    }
  });

  test("subscribing loads stale data and invalidation refetches what is watched", async () => {
    const { calls, query } = counted<{ id: number }, number>(
      "item",
      (params, call) => params.id * 10 + call,
    );
    const client = createDataClient();
    const stop = client.subscribe(query, { id: 1 }, () => {});
    await tick();
    assert.equal(client.get(query, { id: 1 }).data, 11);
    await client.fetch(query, { id: 2 });
    client.invalidate(query, { id: 1 });
    await tick();
    assert.equal(client.get(query, { id: 1 }).data, 13);
    assert.equal(calls.length, 3);
    client.invalidate(query);
    await tick();
    assert.equal(calls.length, 4, "only the watched entry reloads");
    assert.equal(client.isStale(query, { id: 2 }), true);
    stop();
    client.dispose();
  });

  test("events listed in invalidateOn refetch the query", async () => {
    const { calls, query } = counted("watchlist", (_, call) => call, {
      invalidateOn: ["WATCHLIST_CHANGED"],
    });
    const client = createDataClient();
    const stop = client.subscribe(query, undefined, () => {});
    await tick();
    globalEvents.emit("WATCHLIST_CHANGED");
    await tick();
    assert.equal(calls.length, 2);
    assert.equal(client.get(query, undefined).data, 2);
    stop();
    client.dispose();
    globalEvents.emit("WATCHLIST_CHANGED");
    await tick();
    assert.equal(calls.length, 2);
  });

  test("set writes data and drops an older request", async () => {
    const gate = deferred<string>();
    const query = defineQuery({ load: () => gate.promise, name: "title" });
    const client = createDataClient();
    const pending = client.fetch(query, undefined);
    client.set(query, undefined, "local");
    client.set(query, undefined, (current) => `${current}!`);
    gate.resolve("server");
    await pending;
    assert.equal(client.get(query, undefined).data, "local!");
    client.dispose();
  });

  test("a forced fetch aborts the running one", async () => {
    const signals: AbortSignal[] = [];
    const query = defineQuery({
      load: (_: void, { signal }) => {
        signals.push(signal);
        return signals.length;
      },
      name: "abort",
    });
    const client = createDataClient();
    const first = client.fetch(query, undefined);
    const second = client.fetch(query, undefined, { force: true });
    await Promise.all([first, second]);
    assert.equal(signals[0]?.aborted, true);
    assert.equal(client.get(query, undefined).data, 2);
    client.dispose();
  });

  test("unwatched entries are dropped after cacheMs", async () => {
    const query = defineQuery({ cacheMs: 0, load: () => 1, name: "gone" });
    const client = createDataClient();
    const stop = client.subscribe(query, undefined, () => {});
    await tick();
    assert.equal(client.get(query, undefined).data, 1);
    stop();
    await tick();
    assert.equal(client.get(query, undefined).status, "idle");
    client.dispose();
  });

  test("focus refreshes stale watched queries that allow it", async () => {
    const time = clock();
    const client = createDataClient({ now: time.now });
    const focused = counted("focused", (_, call) => call, { staleMs: 10 });
    const fixed = counted("fixed", (_, call) => call, {
      refresh: { focus: false },
      staleMs: 10,
    });
    const stops = [
      client.subscribe(focused.query, undefined, () => {}),
      client.subscribe(fixed.query, undefined, () => {}),
    ];
    await tick();
    time.advance(20);
    client.refreshStale("focus");
    await tick();
    assert.equal(focused.calls.length, 2);
    assert.equal(fixed.calls.length, 1);
    document.dispatchEvent(new window.Event("visibilitychange"));
    stops.forEach((stop) => stop());
    client.dispose();
  });

  test("intervalMs keeps a watched query fresh", async () => {
    const { calls, query } = counted("ticker", (_, call) => call, {
      refresh: { intervalMs: 5 },
    });
    const client = createDataClient();
    const stop = client.subscribe(query, undefined, () => {});
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.ok(calls.length >= 3);
    stop();
    const after = calls.length;
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(calls.length, after);
    client.dispose();
  });
});

describe("useQuery", () => {
  test("components with the same key share one load", async () => {
    const gate = deferred<string>();
    const { calls, query } = counted("shared", () => gate.promise);
    const seen: Record<string, any> = {};
    const First = probe(() => useQuery(query, undefined), seen, "first");
    const Second = probe(() => useQuery(query, undefined), seen, "second");
    await render(h(DataProvider, null, h(First), h(Second)));
    assert.equal(seen.first.status, "loading");
    assert.equal(seen.first.fetching, true);
    await act(async () => {
      gate.resolve("hello");
      await gate.promise;
    });
    await flush();
    assert.equal(calls.length, 1);
    assert.equal(seen.first.data, "hello");
    assert.equal(seen.second.status, "ready");
    assert.equal(seen.second.stale, false);
  });

  test("null params wait without loading", async () => {
    const { calls, query } = counted<{ id: number }, number>("off", () => 1);
    const seen: Record<string, any> = {};
    const Off = probe(() => useQuery(query, null), seen, "state");
    await render(h(DataProvider, null, h(Off)));
    await flush();
    assert.equal(seen.state.status, "idle");
    assert.equal(calls.length, 0);
  });

  test("initial data shows at once and skips the first load", async () => {
    const { calls, query } = counted("seeded", () => "server");
    const seen: Record<string, any> = {};
    const Seeded = probe(
      () => useQuery(query, undefined, { initial: "from page" }),
      seen,
      "state",
    );
    await render(h(DataProvider, null, h(Seeded)));
    await flush();
    assert.equal(seen.state.data, "from page");
    assert.equal(seen.state.status, "ready");
    assert.equal(calls.length, 0);
  });

  test("keepPrevious shows the last data while the next key loads", async () => {
    const gates = new Map<number, ReturnType<typeof deferred<string>>>();
    const query = defineQuery<{ page: number }, string>({
      load: ({ page }) => {
        const gate = deferred<string>();
        gates.set(page, gate);
        return gate.promise;
      },
      name: "pages",
    });
    const seen: Record<string, any> = {};
    const Pager = pagerOf(seen, query);
    const view = await render(h(DataProvider, null, h(Pager, { page: 1 })));
    await act(async () => {
      gates.get(1)!.resolve("page 1");
    });
    await flush();
    assert.equal(seen.state.data, "page 1");
    await view.rerender(h(DataProvider, null, h(Pager, { page: 2 })));
    assert.equal(seen.state.data, "page 1");
    assert.equal(seen.state.status, "loading");
    await act(async () => {
      gates.get(2)!.resolve("page 2");
    });
    await flush();
    assert.equal(seen.state.data, "page 2");
  });

  test("refresh forces a new load", async () => {
    const { calls, query } = counted("again", (_, call) => call);
    const seen: Record<string, any> = {};
    const Again = probe(() => useQuery(query, undefined), seen, "state");
    await render(h(DataProvider, null, h(Again)));
    await flush();
    await act(async () => {
      await seen.state.refresh();
    });
    assert.equal(calls.length, 2);
    assert.equal(seen.state.data, 2);
  });
});

describe("useMutation", () => {
  test("a mutation invalidates queries, emits events and keeps its result", async () => {
    const { calls, query } = counted("list", (_, call) => call);
    const emitted: unknown[] = [];
    const stop = globalEvents.subscribe("LIST_SAVED", (payload) =>
      emitted.push(payload),
    );
    const seen: Record<string, any> = {};
    const save = (name: string) =>
      Promise.resolve({ data: name, success: true as const });
    const Reader = probe(() => useQuery(query, undefined), seen, "list");
    const useSave = () =>
      useMutation(save, { emits: "LIST_SAVED", invalidates: [query] });
    const Saver = probe(useSave, seen, "save");
    try {
      await render(h(DataProvider, null, h(Reader), h(Saver)));
      await flush();
      let result: unknown;
      await act(async () => {
        result = await seen.save.run("Watch later");
      });
      await flush();
      assert.equal(result, "Watch later");
      assert.equal(seen.save.status, "ready");
      assert.equal(seen.save.result, "Watch later");
      assert.deepEqual(emitted, [{ result: "Watch later" }]);
      assert.equal(calls.length, 2);
      assert.equal(seen.list.data, 2);
    } finally {
      stop();
    }
  });

  test("a failed mutation reports its error and can be reset", async () => {
    const seen: Record<string, any> = {};
    const errors: unknown[] = [];
    const refuse = () => ({ error: "Taken", success: false as const });
    const useRefuse = () =>
      useMutation(refuse, { onError: (error) => errors.push(error) });
    const Refuser = probe(useRefuse, seen, "mutation");
    await render(h(DataProvider, null, h(Refuser)));
    await act(async () => {
      await seen.mutation.run();
    });
    assert.equal(seen.mutation.status, "error");
    assert.equal(seen.mutation.error, "Taken");
    assert.deepEqual(errors, ["Taken"]);
    await act(async () => seen.mutation.reset());
    assert.equal(seen.mutation.status, "idle");
  });
});

describe("data prefetch", () => {
  test("hovering a link loads the matching route's query", async () => {
    const { calls, query } = counted<{ id: string }, string>(
      "movie-page",
      ({ id }) => `movie ${id}`,
      { route: "/movie/:id" },
    );
    const restore = configureData({ prefetch: [query] });
    const seen: Record<string, any> = {};
    const Navigation = probe(useNavigation, seen, "navigation");
    const Reader = probe(() => useQuery(query, { id: "7" }), seen, "movie");
    try {
      await render(
        h(
          ModuleHost,
          { modules: [navigationModule, dataModule] },
          h(Navigation),
        ),
      );
      await act(async () => {
        seen.navigation.prefetch("/movie/7");
        seen.navigation.prefetch("/series/7");
      });
      await flush();
      assert.deepEqual(calls, [{ id: "7" }]);
      await render(
        h(ModuleHost, { modules: [navigationModule, dataModule] }, h(Reader)),
      );
      await flush();
      assert.equal(calls.length, 2, "a separate provider has its own cache");
    } finally {
      restore();
    }
  });
});
