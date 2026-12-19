import { defineThemeSpec, type ResolvedTheme } from "@/react/theme";

import type { BackgroundMotion, BackgroundThemeSlot } from "./types";

export const backgroundTheme = defineThemeSpec<
  BackgroundThemeSlot,
  BackgroundMotion
>("background");

export const BACKGROUND_REGISTRY_KEY = "page-background";
export const BACKGROUND_MEDIA_ID = "background";

export const DEFAULT_AUDIBLE_VOLUME = 0.8;
export const PROXY_UNMUTE_VOLUME = 0.7;

export type Theme = ResolvedTheme<BackgroundThemeSlot>;
