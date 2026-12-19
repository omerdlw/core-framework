import { contextMenuTheme } from "@omerdlw/base-framework/context-menu";
import { defineTheme } from "@omerdlw/base-framework/theme";

import { LAYER } from "../layers";
import { contextMenuMotion } from "../motion/context-menu";
import { SHELL } from "../tones";

export const contextMenuThemeConfig = defineTheme(contextMenuTheme, {
  slots: {
    backdrop: "fixed inset-0",
    menu: `max-w-sm min-w-64 overflow-hidden rounded-3xl ${SHELL}`,
    header: "mb-2 flex items-center gap-3 border-b border-white/10 pb-2",
    headerIcon:
      "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/5 bg-cover bg-center bg-no-repeat text-zinc-400 ring-1 ring-inset ring-white/10",
    headerText: "h-full w-full min-w-0 space-y-0.5",
    headerEyebrow:
      "text-[11px] font-semibold tracking-wide text-zinc-500 uppercase",
    headerTitle: "truncate text-sm font-semibold text-zinc-100",
    headerDescription: "text-xs text-zinc-400",
    separator: "mx-3 my-1.5 h-px bg-white/10",
    item: "group flex h-10 w-full items-center gap-2.5 rounded-2xl px-3 text-left text-sm font-medium text-zinc-400 hover:bg-white/10 hover:text-zinc-100 data-[active=true]:bg-white/10 data-[active=true]:text-zinc-100 disabled:pointer-events-none disabled:opacity-50",
    itemIcon: "shrink-0 text-zinc-500",
    itemLabel: "grow truncate",
    itemShortcut:
      "ml-2 shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-500 uppercase ring-1 ring-inset ring-white/10",
  },
  styles: {
    backdrop: { zIndex: LAYER.CONTEXT_MENU_BACKDROP },
    menu: { padding: 8, zIndex: LAYER.CONTEXT_MENU },
  },
  motion: contextMenuMotion,
});
