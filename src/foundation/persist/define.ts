import { isPlainObject, report } from "@/foundation/utils";

import {
  cookieStorage,
  localStorageAdapter,
  memoryStorage,
  sessionStorageAdapter,
} from "./storage";
import type {
  Preferences,
  PreferencesConfig,
  StorageAdapter,
  StorageKind,
} from "./types";

interface Envelope {
  readonly d: unknown;
  readonly v: number;
}

function adapterFor<T>(config: PreferencesConfig<T>): () => StorageAdapter {
  let adapter: StorageAdapter | null = null;
  const kind: StorageKind | StorageAdapter = config.storage ?? "local";
  return () => {
    if (adapter) return adapter;
    if (typeof kind !== "string") adapter = kind;
    else if (kind === "cookie") adapter = cookieStorage(config.cookie);
    else if (kind === "session") adapter = sessionStorageAdapter();
    else if (kind === "memory") adapter = memoryStorage();
    else adapter = localStorageAdapter();
    return adapter;
  };
}

function withDefaults<T>(defaults: T, value: unknown): unknown {
  return isPlainObject(defaults) && isPlainObject(value)
    ? { ...defaults, ...value }
    : value;
}

function isEnvelope(value: unknown): value is Envelope {
  return (
    isPlainObject(value) &&
    typeof (value as { v?: unknown }).v === "number" &&
    "d" in value
  );
}

export function definePreferences<T>(
  config: PreferencesConfig<T>,
): Preferences<T> {
  const version = config.version ?? 1;
  const defaults = Object.freeze(config.defaults);

  const read = (raw: string): unknown => {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return raw;
    }
  };

  const parse = (raw: string | null | undefined): T => {
    if (!raw) return defaults;
    try {
      const stored = read(raw);
      const current = isEnvelope(stored)
        ? stored.v === version
          ? stored.d
          : config.migrate?.(stored.d, stored.v)
        : config.migrate?.(stored, 0);
      if (current === undefined || current === null) return defaults;
      const merged = withDefaults(defaults, current);
      if (!config.validate) return merged as T;
      return config.validate(merged) ?? defaults;
    } catch (error) {
      report(`Preferences "${config.key}"`, error, "warn");
      return defaults;
    }
  };

  return Object.freeze({
    defaults,
    key: config.key,
    parse,
    serialize: (value: T) => JSON.stringify({ d: value, v: version }),
    storage: adapterFor(config),
    version,
  });
}
