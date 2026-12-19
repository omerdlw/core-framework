"use client";

import { type ReactNode, use, useMemo, useState } from "react";

import {
  createPreferencesStore,
  type Preferences,
  type PreferencesStore,
  type PreferencesUpdate,
} from "@/foundation/persist";
import { getOrCreateGlobalContext } from "@/react/context";
import { useStore } from "@/react/hooks";

type Stores = ReadonlyMap<string, PreferencesStore<unknown>>;

const EMPTY: Stores = new Map();
const PreferencesContext = getOrCreateGlobalContext<Stores>(
  "PreferencesContext",
  EMPTY,
);

const SHARED_KEY = Symbol.for("@omerdlw/base-framework/preferences/stores");
type GlobalWithStores = typeof globalThis & {
  [SHARED_KEY]?: Map<string, PreferencesStore<unknown>>;
};

function sharedStore<T>(preferences: Preferences<T>): PreferencesStore<T> {
  const scope = globalThis as GlobalWithStores;
  const stores = (scope[SHARED_KEY] ??= new Map());
  let store = stores.get(preferences.key) as PreferencesStore<T> | undefined;
  if (!store) {
    store = createPreferencesStore(preferences);
    stores.set(preferences.key, store);
  }
  return store;
}

export interface PreferencesProviderProps<T> {
  readonly children?: ReactNode;
  readonly initial?: T;
  readonly preferences: Preferences<T>;
}

export function PreferencesProvider<T>({
  children,
  initial,
  preferences,
}: PreferencesProviderProps<T>) {
  const parent = use(PreferencesContext);
  const [store] = useState(() =>
    createPreferencesStore(preferences, { initial }),
  );
  const stores = useMemo(() => {
    const next = new Map(parent);
    next.set(preferences.key, store as PreferencesStore<unknown>);
    return next;
  }, [parent, preferences.key, store]);
  return <PreferencesContext value={stores}>{children}</PreferencesContext>;
}

export function usePreferencesStore<T>(
  preferences: Preferences<T>,
): PreferencesStore<T> {
  const provided = use(PreferencesContext).get(preferences.key) as
    PreferencesStore<T> | undefined;
  return provided ?? sharedStore(preferences);
}

export function usePreference<T, S>(
  preferences: Preferences<T>,
  select: (value: T) => S,
  isEqual?: (a: S, b: S) => boolean,
): S {
  return useStore(usePreferencesStore(preferences), select, isEqual);
}

export function usePreferences<T>(
  preferences: Preferences<T>,
): readonly [T, (update: PreferencesUpdate<T>) => boolean, () => void] {
  const store = usePreferencesStore(preferences);
  const value = useStore(store);
  return [value, store.update, store.reset] as const;
}
