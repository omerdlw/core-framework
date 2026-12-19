import { defineThemeSpec } from "@/react/theme";

import {
  type ContextMenuMotion,
  type ContextMenuPosition,
  type ContextMenuThemeSlot,
} from "./types";

export const contextMenuTheme = defineThemeSpec<
  ContextMenuThemeSlot,
  ContextMenuMotion
>("context-menu");

export const CURRENT_PAGE_KEY = "current-page";
export const GLOBAL_MENU_KEY = "*";
export const MENU_SCREEN_MARGIN = 10;
export const REGISTRY_CLEANUP_DELAY_MS = 600;
export const HEADER_ICON_SIZE = 20;
export const ITEM_ICON_SIZE = 18;

export const PRIORITY_WEIGHT = 10_000;
export const ROUTE_WEIGHT = 100;
export const EXACT_ROUTE_SCORE = 100;
export const CURRENT_PAGE_SCORE = 70;
export const GLOBAL_MENU_SCORE = 40;
export const DEFAULT_ROUTE_SCORE = 10;
export const MAX_TARGET_SCORE = 100;

export const CONTEXT_MENU_VISIBILITY_EVENT = "context-menu:visibility";
export const INITIAL_POSITION: ContextMenuPosition = Object.freeze({
  x: 0,
  y: 0,
});
