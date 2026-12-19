"use client";

import { useRef, useSyncExternalStore } from "react";

import { type ExternalStore } from "@/foundation/utils";

const selectWholeState = <T>(state: T) => state;

export function useStore<TState, TSlice = TState>(
  store: ExternalStore<TState>,
  selector: (state: TState) => TSlice = selectWholeState as unknown as (
    state: TState,
  ) => TSlice,
  isEqual: (a: TSlice, b: TSlice) => boolean = Object.is,
): TSlice {
  const cacheRef = useRef<{
    isEqual: ((a: TSlice, b: TSlice) => boolean) | null;
    selected: TSlice | undefined;
    selector: ((state: TState) => TSlice) | null;
    snapshot: TState | null;
  }>({
    isEqual: null,
    selected: undefined,
    selector: null,
    snapshot: null,
  });

  const getSelectedSnapshot = () => {
    const snapshot = store.getSnapshot();
    const cache = cacheRef.current;
    if (
      cache.snapshot === snapshot &&
      cache.selector === selector &&
      cache.isEqual === isEqual
    ) {
      return cache.selected as TSlice;
    }

    const selected = selector(snapshot);
    if (
      cache.snapshot !== null &&
      cache.isEqual === isEqual &&
      isEqual(cache.selected as TSlice, selected)
    ) {
      cache.snapshot = snapshot;
      cache.selector = selector;
      return cache.selected as TSlice;
    }

    cacheRef.current = {
      isEqual,
      selected,
      selector,
      snapshot,
    };
    return selected;
  };

  const serverRef = useRef<{
    selected: TSlice;
    selector: (state: TState) => TSlice;
    snapshot: TState;
  } | null>(null);
  const getServerSnapshot = store.getServerSnapshot;
  const getSelectedServerSnapshot = getServerSnapshot
    ? () => {
        const snapshot = getServerSnapshot();
        const cached = serverRef.current;
        if (cached?.snapshot === snapshot && cached.selector === selector) {
          return cached.selected;
        }
        const selected = selector(snapshot);
        serverRef.current = { selected, selector, snapshot };
        return selected;
      }
    : getSelectedSnapshot;

  return useSyncExternalStore(
    store.subscribe,
    getSelectedSnapshot,
    getSelectedServerSnapshot,
  );
}
