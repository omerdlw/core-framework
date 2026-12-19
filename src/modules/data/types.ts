import type { ModuleRuntime } from "@/core/kernel";

export type QueryStatus = "idle" | "loading" | "ready" | "error";

export type QueryParams = Readonly<Record<string, unknown>> | void;

export type Loaded<T> = T extends {
  readonly success: true;
  readonly data: infer D;
}
  ? D
  : Exclude<T, { readonly success: false }>;

export interface QueryLoadContext {
  readonly signal: AbortSignal;
}

export interface QueryRefresh {
  focus?: boolean;
  intervalMs?: number | null;
  reconnect?: boolean;
}

export type QueryRoute<P> = string | ((pathname: string) => P | null);

export interface QueryConfig<P extends QueryParams, T> {
  cacheMs?: number;
  invalidateOn?: readonly string[];
  load: (params: P, context: QueryLoadContext) => Promise<T> | T;
  name: string;
  refresh?: QueryRefresh;
  retry?: number;
  route?: QueryRoute<P>;
  staleMs?: number;
}

export interface Query<P extends QueryParams = QueryParams, T = unknown> {
  readonly cacheMs: number;
  readonly invalidateOn: readonly string[];
  readonly load: (params: P, context: QueryLoadContext) => Promise<T> | T;
  readonly name: string;
  readonly refresh: Readonly<Required<QueryRefresh>>;
  readonly retry: number;
  readonly route: QueryRoute<P> | null;
  readonly staleMs: number;
  readonly keyOf: (params: P) => string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- query parameter and data types are erased for any registered query
export type AnyQuery = Query<any, any>;

export type QueryParamsOf<Q> = Q extends Query<infer P, unknown> ? P : never;
export type QueryDataOf<Q> =
  Q extends Query<QueryParams, infer T> ? Loaded<T> : never;

export interface QuerySnapshot<T> {
  readonly data: T | undefined;
  readonly error: unknown;
  readonly fetching: boolean;
  readonly status: QueryStatus;
  readonly updatedAt: number;
}

export interface QueryState<T> extends QuerySnapshot<T> {
  readonly refresh: () => Promise<void>;
  readonly stale: boolean;
}

export interface UseQueryOptions<T> {
  enabled?: boolean;
  initial?: T;
  keepPrevious?: boolean;
}

export interface DataClient {
  readonly fetch: <P extends QueryParams, T>(
    query: Query<P, T>,
    params: P,
    options?: { force?: boolean },
  ) => Promise<QuerySnapshot<Loaded<T>>>;
  readonly get: <P extends QueryParams, T>(
    query: Query<P, T>,
    params: P,
  ) => QuerySnapshot<Loaded<T>>;
  readonly invalidate: <P extends QueryParams, T>(
    query: Query<P, T>,
    params?: P,
  ) => void;
  readonly isStale: <P extends QueryParams, T>(
    query: Query<P, T>,
    params: P,
  ) => boolean;
  readonly prefetch: <P extends QueryParams, T>(
    query: Query<P, T>,
    params: P,
  ) => Promise<void>;
  readonly dispose: () => void;
  readonly refreshStale: (reason: "focus" | "reconnect") => void;
  readonly set: <P extends QueryParams, T>(
    query: Query<P, T>,
    params: P,
    value: Loaded<T> | ((current: Loaded<T> | undefined) => Loaded<T>),
  ) => void;
  readonly subscribe: <P extends QueryParams, T>(
    query: Query<P, T>,
    params: P,
    listener: () => void,
  ) => () => void;
}

export interface DataClientOptions {
  now?: () => number;
}

export type DataRuntime = ModuleRuntime<null, DataClient>;

export interface DataSettings {
  readonly prefetch: readonly AnyQuery[];
}

export interface MutationOptions<A extends unknown[], R> {
  emits?: string | readonly string[];
  invalidates?: readonly (AnyQuery | readonly [AnyQuery, QueryParams])[];
  onError?: (error: unknown, ...args: A) => void;
  onSuccess?: (result: Loaded<R>, ...args: A) => void;
}

export interface MutationState<A extends unknown[], R> {
  readonly error: unknown;
  readonly pending: boolean;
  readonly reset: () => void;
  readonly result: Loaded<R> | undefined;
  readonly run: (...args: A) => Promise<Loaded<R> | undefined>;
  readonly status: "idle" | "pending" | "ready" | "error";
}
