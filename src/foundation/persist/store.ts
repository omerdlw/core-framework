import { createStore, shallowEqual } from "@/foundation/utils";

import type {
  Preferences,
  PreferencesStore,
  PreferencesStoreOptions,
  PreferencesUpdate,
} from "./types";

export function readPreferences<T>(
  preferences: Preferences<T>,
  raw: string | null | undefined,
): T {
  return preferences.parse(raw);
}

export function createPreferencesStore<T>(
  preferences: Preferences<T>,
  options: PreferencesStoreOptions<T> = {},
): PreferencesStore<T> {
  const storage = options.storage ?? preferences.storage();
  const server = options.initial ?? preferences.defaults;
  const load = () => {
    const raw = storage.get(preferences.key);
    return raw === null ? server : preferences.parse(raw);
  };
  let writing = false;
  const store = createStore<T>(load, {
    equal: shallowEqual,
    freezeSnapshots: false,
    server,
    watch: (watched) =>
      storage.watch?.(preferences.key, () => {
        if (!writing) watched.publish(load());
      }) ?? (() => {}),
  });

  const save = (value: T) => {
    writing = true;
    try {
      if (value === preferences.defaults) storage.remove(preferences.key);
      else storage.set(preferences.key, preferences.serialize(value));
    } finally {
      writing = false;
    }
  };

  const publish: PreferencesStore<T>["publish"] = (next) => {
    const changed = store.publish(next);
    if (changed) save(store.getSnapshot());
    return changed;
  };

  const update = (change: PreferencesUpdate<T>): boolean =>
    publish((current) => {
      if (typeof change === "function") {
        return (change as (value: T) => T)(current);
      }
      return (
        current &&
        typeof current === "object" &&
        change &&
        typeof change === "object"
          ? { ...current, ...change }
          : change
      ) as T;
    });

  return Object.freeze({
    ...store,
    publish,
    reset: () => {
      publish(preferences.defaults);
    },
    setState: (change: Partial<T> | ((current: T) => T)) =>
      update(change as PreferencesUpdate<T>),
    update,
  });
}
