import { actionTheme } from "@omerdlw/base-framework/action";
import { defineTheme } from "@omerdlw/base-framework/theme";

import { LAYER } from "../layers";
import { actionMotion } from "../motion/action";
import { BACKDROP, SHELL } from "../tones";

export const actionThemeConfig = defineTheme(actionTheme, {
  slots: {
    backdrop: `fixed inset-0 flex items-start justify-center px-4 pt-[18vh] ${BACKDROP}`,
    palette: `w-full max-w-lg overflow-hidden rounded-3xl ${SHELL}`,
    search: "border-b border-white/10 px-4",
    input:
      "h-14 w-full bg-transparent text-base text-zinc-100 outline-none placeholder:text-zinc-500",
    list: "max-h-80 overflow-y-auto p-2",
    group:
      "px-3 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase",
    item: "flex h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 text-sm text-zinc-400 data-[active=true]:bg-white/10 data-[active=true]:text-zinc-100 data-[danger=true]:text-red-400 data-[disabled=true]:cursor-default data-[disabled=true]:opacity-40",
    itemIcon: "shrink-0 text-zinc-500",
    itemText: "flex min-w-0 grow flex-col",
    itemLabel: "truncate font-medium",
    itemDescription: "truncate text-xs text-zinc-500",
    itemShortcut:
      "shrink-0 rounded-full bg-white/5 px-2 py-0.5 font-sans text-[11px] text-zinc-500 ring-1 ring-inset ring-white/10",
    empty: "px-3 py-8 text-center text-sm text-zinc-500",
  },
  styles: {
    backdrop: { zIndex: LAYER.ACTION_PALETTE },
  },
  motion: actionMotion,
});
