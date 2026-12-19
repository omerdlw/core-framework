import type { SceneSettings } from "./types";

const SETTINGS_KEY = Symbol.for("@omerdlw/base-framework/scene/settings");
type GlobalWithSettings = typeof globalThis & {
  [SETTINGS_KEY]?: Readonly<SceneSettings>;
};
const globalScope = globalThis as GlobalWithSettings;

export function getSceneSettings(): Readonly<SceneSettings> {
  return (globalScope[SETTINGS_KEY] ??= Object.freeze({
    enter: null,
    exit: null,
  }));
}

export function configureScene(input: Partial<SceneSettings>): () => void {
  const previous = getSceneSettings();
  const next = Object.freeze({
    enter: input.enter === undefined ? previous.enter : input.enter,
    exit: input.exit === undefined ? previous.exit : input.exit,
  });
  globalScope[SETTINGS_KEY] = next;
  return () => {
    if (globalScope[SETTINGS_KEY] === next)
      globalScope[SETTINGS_KEY] = previous;
  };
}
