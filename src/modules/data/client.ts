import { globalEvents } from "@/foundation/events";
import { isFailure } from "@/foundation/result";
import { report } from "@/foundation/utils";

import { IDLE_SNAPSHOT, QUERY_STATUS, RETRY_BASE_MS } from "./constants";
import type {
  AnyQuery,
  DataClient,
  DataClientOptions,
  QueryParams,
  QuerySnapshot,
} from "./types";

interface Request {
  readonly controller: AbortController;
  readonly promise: Promise<void>;
}

interface Entry {
  readonly key: string;
  readonly params: unknown;
  readonly query: AnyQuery;
  gc: ReturnType<typeof setTimeout> | null;
  interval: ReturnType<typeof setInterval> | null;
  invalid: boolean;
  readonly listeners: Set<() => void>;
  observers: number;
  request: Request | null;
  snapshot: QuerySnapshot<unknown>;
}

function unwrap(value: unknown): unknown {
  if (
    value !== null &&
    typeof value === "object" &&
    (value as { success?: unknown }).success === true &&
    "data" in value
  ) {
    return value.data;
  }
  return value;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

async function attempt(entry: Entry, signal: AbortSignal): Promise<unknown> {
  for (let tries = 0; ; tries += 1) {
    try {
      return await entry.query.load(entry.params, { signal });
    } catch (error) {
      if (tries >= entry.query.retry || signal.aborted) throw error;
      await wait(RETRY_BASE_MS * 2 ** tries, signal);
    }
  }
}

export function createDataClient({
  now = Date.now,
}: DataClientOptions = {}): DataClient {
  const entries = new Map<string, Entry>();
  const watched = new Map<string, () => void>();
  let observed = 0;
  let detachWindow: (() => void) | null = null;

  const publish = (entry: Entry, patch: Partial<QuerySnapshot<unknown>>) => {
    entry.snapshot = Object.freeze({ ...entry.snapshot, ...patch });
    for (const listener of [...entry.listeners]) listener();
  };

  const isStaleEntry = (entry: Entry) =>
    entry.invalid ||
    entry.snapshot.updatedAt === 0 ||
    now() - entry.snapshot.updatedAt >= entry.query.staleMs;

  const matching = (query: AnyQuery, params?: unknown) => {
    const key = params === undefined ? null : query.keyOf(params);
    return [...entries.values()].filter(
      (entry) =>
        entry.query.name === query.name && (key === null || entry.key === key),
    );
  };

  function dropLater(entry: Entry) {
    if (entries.get(entry.key) !== entry) return;
    if (entry.gc !== null) clearTimeout(entry.gc);
    entry.gc = setTimeout(() => {
      entry.gc = null;
      if (entry.observers > 0) return;
      entry.request?.controller.abort();
      entries.delete(entry.key);
    }, entry.query.cacheMs);
    (entry.gc as { unref?: () => void }).unref?.();
  }

  function start(entry: Entry, force: boolean): Promise<void> {
    if (entry.request && !force) return entry.request.promise;
    entry.request?.controller.abort();
    const controller = new AbortController();
    const current = () =>
      !controller.signal.aborted && entry.request?.controller === controller;
    publish(entry, {
      fetching: true,
      status:
        entry.snapshot.status === QUERY_STATUS.READY
          ? QUERY_STATUS.READY
          : QUERY_STATUS.LOADING,
    });
    const promise = attempt(entry, controller.signal).then(
      (value) => {
        if (!current()) return;
        entry.request = null;
        if (isFailure(value)) {
          entry.invalid = true;
          publish(entry, {
            error: value.error,
            fetching: false,
            status: QUERY_STATUS.ERROR,
          });
          return;
        }
        entry.invalid = false;
        publish(entry, {
          data: unwrap(value),
          error: null,
          fetching: false,
          status: QUERY_STATUS.READY,
          updatedAt: now(),
        });
      },
      (error: unknown) => {
        if (!current()) return;
        entry.request = null;
        entry.invalid = true;
        report(`Query "${entry.query.name}"`, error);
        publish(entry, {
          error,
          fetching: false,
          status: QUERY_STATUS.ERROR,
        });
      },
    );
    entry.request = { controller, promise };
    return promise;
  }

  function invalidateEntry(entry: Entry) {
    entry.invalid = true;
    if (entry.observers > 0) void start(entry, true);
  }

  function watchEvents(query: AnyQuery) {
    if (query.invalidateOn.length === 0 || watched.has(query.name)) return;
    const stops = query.invalidateOn.map((event) =>
      globalEvents.subscribe(event, () => {
        for (const entry of matching(query)) invalidateEntry(entry);
      }),
    );
    watched.set(query.name, () => stops.forEach((stop) => stop()));
  }

  function entryOf(query: AnyQuery, params: unknown): Entry {
    const key = query.keyOf(params);
    const existing = entries.get(key);
    if (existing) return existing;
    const entry: Entry = {
      gc: null,
      interval: null,
      invalid: false,
      key,
      listeners: new Set(),
      observers: 0,
      params,
      query,
      request: null,
      snapshot: IDLE_SNAPSHOT,
    };
    entries.set(key, entry);
    watchEvents(query);
    dropLater(entry);
    return entry;
  }

  function refreshStale(reason: "focus" | "reconnect") {
    for (const entry of entries.values()) {
      if (
        entry.observers > 0 &&
        entry.query.refresh[reason] &&
        !entry.request &&
        isStaleEntry(entry)
      ) {
        void start(entry, false);
      }
    }
  }

  function attachWindow() {
    if (detachWindow || typeof window === "undefined") return;
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshStale("focus");
    };
    const onOnline = () => refreshStale("reconnect");
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onOnline);
    detachWindow = () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", onOnline);
      detachWindow = null;
    };
  }

  const client: DataClient = {
    dispose() {
      for (const entry of entries.values()) {
        entry.request?.controller.abort();
        if (entry.gc !== null) clearTimeout(entry.gc);
        if (entry.interval !== null) clearInterval(entry.interval);
      }
      entries.clear();
      for (const stop of watched.values()) stop();
      watched.clear();
      detachWindow?.();
      observed = 0;
    },
    async fetch(query, params, { force = false } = {}) {
      const entry = entryOf(query, params);
      if (force || isStaleEntry(entry) || entry.request) {
        void start(entry, force);
        while (entry.request) await entry.request.promise;
      }
      return entry.snapshot as QuerySnapshot<never>;
    },
    get(query, params) {
      return (entries.get(query.keyOf(params))?.snapshot ??
        IDLE_SNAPSHOT) as QuerySnapshot<never>;
    },
    invalidate(query, params) {
      for (const entry of matching(query, params)) invalidateEntry(entry);
    },
    isStale(query, params) {
      const entry = entries.get(query.keyOf(params));
      return entry ? isStaleEntry(entry) : true;
    },
    prefetch(query, params) {
      const entry = entryOf(query, params);
      if (!entry.request && !isStaleEntry(entry)) return Promise.resolve();
      return start(entry, false);
    },
    refreshStale,
    set(query, params, value) {
      const entry = entryOf(query, params);
      entry.request?.controller.abort();
      entry.request = null;
      entry.invalid = false;
      const data =
        typeof value === "function"
          ? (value as (current: unknown) => unknown)(entry.snapshot.data)
          : value;
      publish(entry, {
        data,
        error: null,
        fetching: false,
        status: QUERY_STATUS.READY,
        updatedAt: now(),
      });
    },
    subscribe(query, params: QueryParams, listener) {
      const entry = entryOf(query, params);
      entry.listeners.add(listener);
      entry.observers += 1;
      observed += 1;
      attachWindow();
      if (entry.gc !== null) {
        clearTimeout(entry.gc);
        entry.gc = null;
      }
      const { intervalMs } = entry.query.refresh;
      if (entry.observers === 1 && intervalMs && intervalMs > 0) {
        entry.interval = setInterval(() => {
          if (!entry.request) {
            entry.invalid = true;
            void start(entry, false);
          }
        }, intervalMs);
      }
      if (!entry.request && isStaleEntry(entry)) void start(entry, false);
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        entry.listeners.delete(listener);
        entry.observers -= 1;
        observed -= 1;
        if (entry.observers === 0) {
          if (entry.interval !== null) clearInterval(entry.interval);
          entry.interval = null;
          dropLater(entry);
        }
        if (observed === 0) detachWindow?.();
      };
    },
  };
  return Object.freeze(client);
}
