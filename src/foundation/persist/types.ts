import type { ExternalStore } from "@/foundation/utils";

export interface StorageAdapter {
  readonly get: (key: string) => string | null;
  readonly remove: (key: string) => void;
  readonly set: (key: string, value: string) => void;
  readonly watch?: (key: string, listener: () => void) => () => void;
}

export interface CookieOptions {
  readonly domain?: string;
  readonly maxAgeDays?: number;
  readonly path?: string;
  readonly sameSite?: "lax" | "strict" | "none";
  readonly secure?: boolean;
}

export type StorageKind = "local" | "session" | "cookie" | "memory";

export interface PreferencesConfig<T> {
  readonly cookie?: CookieOptions;
  readonly defaults: T;
  readonly key: string;
  readonly migrate?: (stored: unknown, version: number) => unknown;
  readonly storage?: StorageKind | StorageAdapter;
  readonly validate?: (value: unknown) => T | null | undefined;
  readonly version?: number;
}

export interface Preferences<T> {
  readonly defaults: T;
  readonly key: string;
  readonly parse: (raw: string | null | undefined) => T;
  readonly serialize: (value: T) => string;
  readonly storage: () => StorageAdapter;
  readonly version: number;
}

export type PreferencesUpdate<T> =
  (T extends object ? Partial<T> : T) | ((current: T) => T);

export interface PreferencesStore<T> extends ExternalStore<T> {
  readonly reset: () => void;
  readonly update: (update: PreferencesUpdate<T>) => boolean;
}

export interface PreferencesStoreOptions<T> {
  readonly initial?: T;
  readonly storage?: StorageAdapter;
}
