import { report } from "./report";

/**
 * A minimal store compatible with `useSyncExternalStore`.
 */
export interface ExternalStore<TState = unknown> {
  readonly getSnapshot: () => TState;
  readonly publish: (
    nextState: TState | ((currentState: TState) => TState),
  ) => boolean;
  readonly setState: (
    updater: Partial<TState> | ((currentState: TState) => TState),
  ) => boolean;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getServerSnapshot?: () => TState;
}

function freezeStoreSnapshot<TState>(state: TState): TState {
  if (
    process.env.NODE_ENV === "production" ||
    !state ||
    typeof state !== "object"
  ) {
    return state;
  }

  const seen = new WeakSet<object>();
  const freeze = (value: object): void => {
    if (seen.has(value) || Object.isFrozen(value)) return;
    seen.add(value);

    const prototype: unknown = Object.getPrototypeOf(value);
    const isPlainContainer =
      Array.isArray(value) ||
      prototype === Object.prototype ||
      prototype === null;
    if (isPlainContainer) {
      for (const key of Reflect.ownKeys(value)) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor || !("value" in descriptor)) continue;
        const child: unknown = descriptor.value;
        if (child !== null && typeof child === "object") freeze(child);
      }
    }

    Object.freeze(value);
  };

  freeze(state);
  return state;
}

/**
 * Options for `createStore`.
 */
export interface CreateStoreOptions<TState = unknown> {
  equal?: (a: TState, b: TState) => boolean;
  freezeSnapshots?: boolean;
  server?: TState;
  watch?: (store: ExternalStore<TState>) => () => void;
}

function notifyListeners(listeners: ReadonlySet<() => void>): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch (error) {
      report("CoreStore subscriber", error, "warn");
    }
  }
}

/**
 * Creates an external store. The initial state may be a function, called on
 * the first read. Snapshots are deep-frozen outside production unless
 * `freezeSnapshots` is false. `server` is the snapshot used while rendering on
 * the server; `watch` runs while the store has subscribers and returns its
 * cleanup.
 */
export function createStore<TState = Record<string, unknown>>(
  initialState: TState | (() => TState),
  options: CreateStoreOptions<TState> = {},
): ExternalStore<TState> {
  const { equal = Object.is, freezeSnapshots = true, watch } = options;
  const listeners = new Set<() => void>();
  const prepare = freezeSnapshots
    ? freezeStoreSnapshot
    : <T>(state: T): T => state;
  let ready = false;
  let snapshot = undefined as TState;
  let unwatch: (() => void) | null = null;

  const read = (): TState => {
    if (!ready) {
      ready = true;
      snapshot = prepare(
        typeof initialState === "function"
          ? (initialState as () => TState)()
          : initialState,
      );
    }
    return snapshot;
  };

  const publish = (
    nextStateOrUpdater: TState | ((currentState: TState) => TState),
  ): boolean => {
    const current = read();
    const nextState =
      typeof nextStateOrUpdater === "function"
        ? (nextStateOrUpdater as (currentState: TState) => TState)(current)
        : nextStateOrUpdater;
    if (Object.is(current, nextState) || equal(current, nextState)) {
      return false;
    }
    snapshot = prepare(nextState);
    notifyListeners(listeners);
    return true;
  };

  const setState = (
    updater: Partial<TState> | ((currentState: TState) => TState),
  ): boolean => {
    if (typeof updater === "function") {
      return publish(updater);
    }
    const current = read();
    if (
      current &&
      typeof current === "object" &&
      updater &&
      typeof updater === "object"
    ) {
      return publish({ ...current, ...updater });
    }
    return publish(updater as TState);
  };

  const store: ExternalStore<TState> = Object.freeze({
    getSnapshot: read,
    ...("server" in options
      ? { getServerSnapshot: () => options.server as TState }
      : {}),
    publish,
    setState,
    subscribe(listener: () => void) {
      if (typeof listener !== "function") return () => {};
      listeners.add(listener);
      if (listeners.size === 1 && watch) unwatch = watch(store);
      return () => {
        if (!listeners.delete(listener) || listeners.size > 0) return;
        unwatch?.();
        unwatch = null;
      };
    },
  });
  return store;
}
