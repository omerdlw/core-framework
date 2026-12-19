import type { AnyQuery, DataSettings } from "./types";

const SETTINGS_KEY = Symbol.for("@omerdlw/base-framework/data/settings");
type GlobalWithSettings = typeof globalThis & {
  [SETTINGS_KEY]?: DataSettings;
};
const globalScope = globalThis as GlobalWithSettings;

export function getDataSettings(): DataSettings {
  return (globalScope[SETTINGS_KEY] ??= Object.freeze({
    prefetch: Object.freeze([]),
  }));
}

export function configureData(input: {
  prefetch?: readonly AnyQuery[];
}): () => void {
  const previous = getDataSettings();
  const next: DataSettings = Object.freeze({
    prefetch: Object.freeze([...(input.prefetch ?? previous.prefetch)]),
  });
  globalScope[SETTINGS_KEY] = next;
  return () => {
    if (globalScope[SETTINGS_KEY] === next)
      globalScope[SETTINGS_KEY] = previous;
  };
}
