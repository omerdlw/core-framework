import { defineThemeSpec } from "@/react/theme";

import { type ControlsThemeSlot } from "./types";

export const CONTROLS_EDGE_INSET = 4;
export const CONTROLS_DOCK_GAP = 8;
export const CONTROLS_DOCK_ELEMENT_ID = "dock-card-stack";
export const CONTROLS_ANCHOR_SELECTOR = '[data-controls-anchor="true"]';
export const CONTROLS_ANCHOR_ATTRIBUTES = Object.freeze([
  "data-controls-anchor",
  "data-controls-hidden",
]);
export const CONTROL_SIDE_NAMES = Object.freeze(["left", "right"] as const);

export const controlsTheme = defineThemeSpec<ControlsThemeSlot>("controls");
