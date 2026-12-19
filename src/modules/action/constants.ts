import { defineThemeSpec } from "@/react/theme";

import type {
  ActionActions,
  ActionMotion,
  ActionState,
  ActionSurface,
  ActionThemeSlot,
} from "./types";

export const actionTheme = defineThemeSpec<ActionThemeSlot, ActionMotion>(
  "action",
);

export const ACTION_SURFACE = Object.freeze({
  DOCK: "dock",
  MENU: "menu",
  PALETTE: "palette",
} as const satisfies Record<string, ActionSurface>);

export const DEFAULT_SURFACES: readonly ActionSurface[] = Object.freeze([
  ACTION_SURFACE.PALETTE,
]);

export const DEFAULT_PALETTE_SHORTCUT = "mod+k";
export const DEFAULT_PLACEHOLDER = "Search actions";
export const DEFAULT_EMPTY_TEXT = "No matching actions";
export const ACTION_KEY_PREFIX = "action:";
export const ITEM_ICON_SIZE = 18;

export const EMPTY_ACTION_STATE: ActionState = Object.freeze({
  entries: Object.freeze([]),
  paletteOpen: false,
});

export const INERT_ACTION_ACTIONS: ActionActions = Object.freeze({
  closePalette: () => {},
  openPalette: () => {},
  register: () => () => {},
  run: () => Promise.resolve(false),
  togglePalette: () => {},
});
