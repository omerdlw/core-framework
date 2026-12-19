import type { Variants } from "motion/react";
import type { ReactNode } from "react";

import type { ModuleRuntime } from "@/core/kernel";

export type ActionSurface = "dock" | "menu" | "palette";

export type ActionSource = ActionSurface | "shortcut" | "call";

export interface ActionRunContext {
  readonly event?: Event | null;
  readonly source: ActionSource;
}

export type ActionCheck = boolean | (() => boolean);

export interface ActionConfig {
  danger?: boolean;
  description?: string | null;
  enabled?: ActionCheck;
  group?: string | null;
  icon?: ReactNode;
  id: string;
  in?: readonly ActionSurface[];
  keywords?: readonly string[];
  label: string;
  order?: number;
  run: (context: ActionRunContext) => unknown;
  shortcut?: string | readonly string[] | null;
  when?: ActionCheck;
}

export interface Action extends Readonly<ActionConfig> {
  readonly in: readonly ActionSurface[];
  readonly with: (overrides: Partial<ActionConfig>) => Action;
}

export interface ActionEntry {
  readonly danger: boolean;
  readonly description: string | null;
  readonly group: string | null;
  readonly icon: ReactNode;
  readonly id: string;
  readonly in: readonly ActionSurface[];
  readonly keywords: readonly string[];
  readonly label: string;
  readonly order: number;
  readonly shortcuts: readonly string[];
  readonly isEnabled: () => boolean;
  readonly isVisible: () => boolean;
  readonly run: (context: ActionRunContext) => unknown;
}

export interface ActionState {
  readonly entries: readonly ActionEntry[];
  readonly paletteOpen: boolean;
}

export interface ActionActions {
  readonly closePalette: () => void;
  readonly openPalette: () => void;
  readonly register: (entries: readonly ActionEntry[]) => () => void;
  readonly run: (
    id: string,
    context?: Partial<ActionRunContext>,
  ) => Promise<boolean>;
  readonly togglePalette: () => void;
}

export type ActionRuntime = ModuleRuntime<ActionState, ActionActions>;

export interface ActionModuleOptions {
  emptyText?: string;
  palette?: boolean;
  paletteShortcut?: string | readonly string[] | null;
  placeholder?: string;
}

export type ActionThemeSlot =
  | "backdrop"
  | "palette"
  | "search"
  | "input"
  | "list"
  | "group"
  | "item"
  | "itemIcon"
  | "itemText"
  | "itemLabel"
  | "itemDescription"
  | "itemShortcut"
  | "empty";

export interface ActionMotion {
  backdrop?: Variants;
  palette?: Variants;
}

export interface ActionPaletteItem {
  readonly entry: ActionEntry;
  readonly enabled: boolean;
}

export interface ActionPaletteGroup {
  readonly items: readonly ActionPaletteItem[];
  readonly name: string | null;
}
