"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isFailure } from "@/foundation/result";
import { report, toUserMessage, UserError } from "@/foundation/utils";

import { useToast } from "./hooks";

type Settled<T> = Exclude<T, { success: false }>;

/**
 * Options for `useTask`.
 */
export interface TaskOptions {
  fallback: string;
  message?: (error: unknown, fallback: string) => string;
  name?: string;
}

/**
 * Options for one `Task.run` call; each one overrides the task's own.
 */
export interface TaskRunOptions {
  fallback?: string;
  key?: string;
  name?: string;
  success?: string;
}

/**
 * What `useTask` returns.
 */
export interface Task {
  busy(key: string): boolean;
  pending: boolean;
  run<T>(
    work: () => Promise<T>,
    options?: TaskRunOptions,
  ): Promise<Settled<T> | null>;
}

type Outcome<T> = { error: unknown; ok: false } | { ok: true; value: T };

const errorText = (error: unknown): string =>
  typeof error === "string" ? error : String(error);

/**
 * Runs async work from a click: one run per `key` at a time, a toast with the
 * user message when it fails (a `{ success: false }` answer counts as a
 * failure), a report for anything that is not a `UserError`, and an optional
 * toast on success. `run` resolves to the answer, or null when it failed or
 * the key was busy.
 */
export function useTask({ fallback, message, name }: TaskOptions): Task {
  const toast = useToast();
  const running = useRef(new Set<string>());
  const [active, setActive] = useState<ReadonlySet<string>>(() => new Set());

  const mark = (key: string, on: boolean) => {
    if (on) running.current.add(key);
    else running.current.delete(key);
    setActive(new Set(running.current));
  };

  async function run<T>(
    work: () => Promise<T>,
    {
      fallback: failure = fallback,
      key = "",
      name: scope = name,
      success,
    }: TaskRunOptions = {},
  ): Promise<Settled<T> | null> {
    if (running.current.has(key)) return null;
    mark(key, true);
    const outcome: Outcome<Settled<T>> = await work().then(
      (value) =>
        isFailure(value)
          ? { error: new UserError(errorText(value.error)), ok: false }
          : { ok: true, value: value as Settled<T> },
      (error: unknown) => ({ error, ok: false }),
    );
    mark(key, false);
    if (outcome.ok) {
      if (success) toast(success);
      return outcome.value;
    }
    const { error } = outcome;
    if (scope && !(error instanceof UserError)) report(scope, error);
    toast(
      message
        ? message(error, failure)
        : toUserMessage(error, { fallback: failure }),
    );
    return null;
  }

  return {
    busy: (key) => active.has(key),
    pending: active.size > 0,
    run,
  };
}

/**
 * One page of a paged list: its items, the cursor of the next page (null at
 * the end) and, when known, the total.
 */
export interface Page<T, C> {
  items: T[];
  next: C | null;
  total?: number | null;
}

/**
 * Options for `usePages`.
 */
export interface PagesOptions<T, C> {
  enabled?: boolean;
  fallback?: string;
  id?: (item: T) => number | string;
  initial?: Page<T, C>;
  key?: unknown;
  load: (cursor: C | null) => Promise<Page<T, C>>;
  name: string;
}

/**
 * What `usePages` returns.
 */
export interface Pages<T, C> {
  drop(gone: (item: T) => boolean): () => void;
  error: unknown;
  hasMore: boolean;
  items: T[];
  loading: boolean;
  more(): void;
  next: C | null;
  pending: boolean;
  reload(): void;
  total: number | null;
  update(change: (items: T[]) => T[]): void;
}

interface PagesState<T, C> {
  error: unknown;
  from: { epoch: number; key: unknown } | null;
  items: T[];
  next: C | null;
  pending: boolean;
  seed: Page<T, C> | undefined;
  total: number | null;
}

function seeded<T, C>(seed: Page<T, C> | undefined): PagesState<T, C> {
  return {
    error: null,
    from: null,
    items: seed?.items ?? [],
    next: seed?.next ?? null,
    pending: false,
    seed,
    total: seed?.total ?? null,
  };
}

/**
 * A list that loads page by page. With `initial` (a server-rendered first
 * page) it loads again only on `reload`; without it, it loads the first page
 * itself whenever `key` changes. `more` appends the next page, skipping items
 * whose `id` is already listed, and shows `fallback` as a toast when it fails.
 * `drop` removes items at once and returns an undo.
 */
export function usePages<T, C>({
  enabled = true,
  fallback,
  id,
  initial,
  key,
  load,
  name,
}: PagesOptions<T, C>): Pages<T, C> {
  const toast = useToast();
  const self = initial === undefined;
  const [state, setState] = useState(() => seeded<T, C>(initial));
  const [epoch, setEpoch] = useState(0);
  const request = useRef(0);
  const busy = useRef(false);

  if (!self && state.seed !== initial) setState(seeded(initial));

  const read = useEffectEvent((cursor: C | null) => load(cursor));

  useEffect(() => {
    if (!enabled || (!self && epoch === 0)) return;
    request.current += 1;
    const mine = request.current;
    const from = { epoch, key };
    read(null).then(
      (page) => {
        if (mine !== request.current) return;
        setState((current) => ({ ...seeded(page), from, seed: current.seed }));
      },
      (error: unknown) => {
        if (mine !== request.current) return;
        setState((current) => ({ ...current, error, from }));
      },
    );
  }, [enabled, epoch, key, self]);

  const wanted = enabled && (self || epoch > 0);
  const current =
    state.from !== null && state.from.epoch === epoch && state.from.key === key;

  const more = () => {
    const cursor = state.next;
    if (cursor === null || busy.current) return;
    busy.current = true;
    const mine = request.current;
    setState((previous) => ({ ...previous, pending: true }));
    void load(cursor).then(
      (page) => {
        busy.current = false;
        if (mine !== request.current) return;
        setState((previous) => {
          const known = id ? new Set(previous.items.map(id)) : null;
          const fresh =
            id && known
              ? page.items.filter((item) => !known.has(id(item)))
              : page.items;
          return {
            ...previous,
            items: [...previous.items, ...fresh],
            next: page.next,
            pending: false,
          };
        });
      },
      (error: unknown) => {
        busy.current = false;
        setState((previous) => ({ ...previous, pending: false }));
        if (!fallback) return;
        report(name, error);
        toast(fallback);
      },
    );
  };

  const drop = (gone: (item: T) => boolean) => {
    let before: PagesState<T, C> | null = null;
    setState((previous) => {
      const count = previous.items.filter(gone).length;
      if (count === 0) return previous;
      before = previous;
      return {
        ...previous,
        items: previous.items.filter((item) => !gone(item)),
        next:
          typeof previous.next === "number"
            ? (Math.max(0, previous.next - count) as C)
            : previous.next,
        total:
          previous.total === null ? null : Math.max(0, previous.total - count),
      };
    });
    return () => {
      if (before) setState(before);
    };
  };

  return {
    drop,
    error: current ? state.error : null,
    hasMore: state.next !== null,
    items: state.items,
    loading: wanted && !current && state.items.length === 0,
    more,
    next: state.next,
    pending: state.pending,
    reload: () => setEpoch((value) => value + 1),
    total: state.total,
    update: (change) =>
      setState((previous) => ({ ...previous, items: change(previous.items) })),
  };
}
