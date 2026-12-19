"use client";

import {
  use,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { globalEvents } from "@/foundation/events";
import { isFailure } from "@/foundation/result";
import { report } from "@/foundation/utils";

import { IDLE_SNAPSHOT, QUERY_STATUS } from "./constants";
import { DataContext, getSharedDataClient } from "./context";
import type {
  AnyQuery,
  DataClient,
  Loaded,
  MutationOptions,
  MutationState,
  Query,
  QueryParams,
  QuerySnapshot,
  QueryState,
  UseQueryOptions,
} from "./types";

const noop = () => {};
const NOT_LOADED = Promise.resolve();

interface Bound<P> {
  readonly key: string | null;
  readonly params: P | null;
  readonly previous: unknown;
}

export function useDataClient(): DataClient {
  return use(DataContext)?.actions ?? getSharedDataClient();
}

export function useQuery<P extends QueryParams, T>(
  query: Query<P, T>,
  params: P | null,
  {
    enabled = true,
    initial,
    keepPrevious = false,
  }: UseQueryOptions<Loaded<T>> = {},
): QueryState<Loaded<T>> {
  const client = useDataClient();
  const key = enabled && params !== null ? query.keyOf(params) : null;
  const [bound, setBound] = useState<Bound<P>>({
    key,
    params: key === null ? null : params,
    previous: undefined,
  });
  if (bound.key !== key) {
    setBound({
      key,
      params: key === null ? null : params,
      previous:
        bound.params === null
          ? bound.previous
          : (client.get(query, bound.params).data ?? bound.previous),
    });
  }

  const subscribe = useCallback(
    (listener: () => void) =>
      bound.params === null
        ? noop
        : client.subscribe(query, bound.params, listener),
    [bound, client, query],
  );
  const read = () =>
    bound.params === null
      ? (IDLE_SNAPSHOT as QuerySnapshot<Loaded<T>>)
      : client.get(query, bound.params);
  const snapshot = useSyncExternalStore(subscribe, read, read);

  useLayoutEffect(() => {
    if (bound.params === null || initial === undefined) return;
    if (client.get(query, bound.params).status === QUERY_STATUS.IDLE) {
      client.set(query, bound.params, initial);
    }
  }, [bound, client, initial, query]);

  let view: QuerySnapshot<Loaded<T>> = snapshot;
  if (view.status === QUERY_STATUS.IDLE && initial !== undefined && key) {
    view = { ...view, data: initial, status: QUERY_STATUS.READY };
  } else if (
    keepPrevious &&
    view.data === undefined &&
    bound.previous !== undefined
  ) {
    view = { ...view, data: bound.previous as Loaded<T> };
  }

  const refresh = useCallback(
    () =>
      bound.params === null
        ? NOT_LOADED
        : client
            .fetch(query, bound.params, { force: true })
            .then(() => undefined),
    [bound, client, query],
  );

  return {
    ...view,
    refresh,
    stale: bound.params === null ? false : client.isStale(query, bound.params),
  };
}

export function usePrefetch() {
  const client = useDataClient();
  return useCallback(
    <P extends QueryParams, T>(query: Query<P, T>, params: P) =>
      client.prefetch(query, params),
    [client],
  );
}

export function useInvalidate() {
  const client = useDataClient();
  return useCallback(
    <P extends QueryParams, T>(query: Query<P, T>, params?: P) =>
      client.invalidate(query, params),
    [client],
  );
}

type MutationStatus = MutationState<unknown[], unknown>["status"];

interface MutationSnapshot<R> {
  readonly error: unknown;
  readonly result: R | undefined;
  readonly status: MutationStatus;
}

const IDLE_MUTATION: MutationSnapshot<never> = Object.freeze({
  error: null,
  result: undefined,
  status: "idle",
});

function invalidateAll(
  client: DataClient,
  targets: MutationOptions<unknown[], unknown>["invalidates"],
) {
  for (const target of targets ?? []) {
    if (Array.isArray(target)) {
      const [query, params] = target as readonly [AnyQuery, QueryParams];
      client.invalidate(query, params);
    } else {
      client.invalidate(target as AnyQuery);
    }
  }
}

export function useMutation<A extends unknown[], R>(
  run: (...args: A) => Promise<R> | R,
  options: MutationOptions<A, R> = {},
): MutationState<A, R> {
  const client = useDataClient();
  const latest = useRef({ options, run });
  const [state, setState] =
    useState<MutationSnapshot<Loaded<R>>>(IDLE_MUTATION);
  const counter = useRef(0);

  useLayoutEffect(() => {
    latest.current = { options, run };
  });

  const execute = useCallback(
    async (...args: A): Promise<Loaded<R> | undefined> => {
      const call = ++counter.current;
      const { options: current, run: perform } = latest.current;
      setState({ error: null, result: undefined, status: "pending" });
      const settle = (next: MutationSnapshot<Loaded<R>>) => {
        if (call === counter.current) setState(next);
      };
      try {
        const value = await perform(...args);
        if (isFailure(value)) {
          settle({ error: value.error, result: undefined, status: "error" });
          current.onError?.(value.error, ...args);
          return undefined;
        }
        const result = (
          value !== null &&
          typeof value === "object" &&
          (value as { success?: unknown }).success === true &&
          "data" in value
            ? (value as { data: unknown }).data
            : value
        ) as Loaded<R>;
        invalidateAll(client, current.invalidates);
        for (const event of typeof current.emits === "string"
          ? [current.emits]
          : (current.emits ?? [])) {
          globalEvents.emit(event, { result });
        }
        settle({ error: null, result, status: "ready" });
        current.onSuccess?.(result, ...args);
        return result;
      } catch (error) {
        report("Mutation", error);
        settle({ error, result: undefined, status: "error" });
        current.onError?.(error, ...args);
        return undefined;
      }
    },
    [client],
  );

  const reset = useCallback(() => {
    counter.current += 1;
    setState(IDLE_MUTATION);
  }, []);

  return {
    error: state.error,
    pending: state.status === "pending",
    reset,
    result: state.result,
    run: execute,
    status: state.status,
  };
}
