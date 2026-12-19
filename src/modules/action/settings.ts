import {
  DEFAULT_EMPTY_TEXT,
  DEFAULT_PALETTE_SHORTCUT,
  DEFAULT_PLACEHOLDER,
} from "./constants";
import type { ActionModuleOptions } from "./types";

type ActionSettings = Readonly<Required<ActionModuleOptions>>;

const SETTINGS_KEY = Symbol.for("@omerdlw/base-framework/action/settings");
type GlobalWithSettings = typeof globalThis & {
  [SETTINGS_KEY]?: ActionSettings;
};
const globalScope = globalThis as GlobalWithSettings;

export function getActionSettings(): ActionSettings {
  return (globalScope[SETTINGS_KEY] ??= Object.freeze({
    emptyText: DEFAULT_EMPTY_TEXT,
    palette: true,
    paletteShortcut: DEFAULT_PALETTE_SHORTCUT,
    placeholder: DEFAULT_PLACEHOLDER,
  }));
}

export function configureActions(input: ActionModuleOptions): () => void {
  const previous = getActionSettings();
  const next: ActionSettings = Object.freeze({
    emptyText: input.emptyText ?? previous.emptyText,
    palette: input.palette ?? previous.palette,
    paletteShortcut:
      input.paletteShortcut === undefined
        ? previous.paletteShortcut
        : input.paletteShortcut,
    placeholder: input.placeholder ?? previous.placeholder,
  });
  globalScope[SETTINGS_KEY] = next;
  return () => {
    if (globalScope[SETTINGS_KEY] === next)
      globalScope[SETTINGS_KEY] = previous;
  };
}
