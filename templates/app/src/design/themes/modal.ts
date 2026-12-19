import { modalTheme } from "@omerdlw/base-framework/modal";
import { defineTheme } from "@omerdlw/base-framework/theme";

import { LAYER } from "../layers";
import { modalMotion } from "../motion/modal";
import { BACKDROP, MUTED, SHELL, WELL } from "../tones";

const PILL =
  "flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium";

export const modalThemeConfig = defineTheme(modalTheme, {
  slots: {
    backdrop: `fixed inset-0 cursor-pointer ${BACKDROP}`,
    dim: `pointer-events-auto absolute inset-0 cursor-pointer ${BACKDROP}`,
    layer: [
      "pointer-events-none fixed inset-0 flex flex-col data-[inset=true]:px-3",
      "data-[position=center]:items-center data-[position=center]:justify-center",
      "data-[position=top]:items-center data-[position=top]:justify-start",
      "data-[position=bottom]:items-center data-[position=bottom]:justify-end",
      "data-[position=left]:items-start data-[position=left]:justify-start",
      "data-[position=right]:items-end data-[position=right]:justify-start",
    ].join(" "),
    frame: [
      "pointer-events-none relative flex max-w-full flex-col select-none data-[active=true]:pointer-events-auto data-[active=true]:select-auto",
      "data-[layout=center]:w-full sm:data-[layout=center]:w-auto",
      "data-[layout=top]:w-full data-[layout=top]:self-stretch data-[layout=top-mobile]:w-full data-[layout=top-mobile]:self-stretch",
      "data-[layout=bottom]:w-full data-[layout=bottom]:self-stretch data-[layout=bottom-mobile]:w-full data-[layout=bottom-mobile]:self-stretch",
      "data-[layout=side-mobile]:w-full data-[layout=side-mobile]:self-stretch",
    ].join(" "),
    panel: "relative flex flex-col",
    panelBare: "overflow-visible bg-transparent",
    panelChrome: [
      `overflow-hidden ${SHELL}`,
      "data-[layout=center]:rounded-[28px]",
      "data-[layout=top]:rounded-b-[28px] data-[layout=bottom]:rounded-t-[28px]",
      "data-[layout=top-mobile]:w-full data-[layout=top-mobile]:rounded-b-[28px]",
      "data-[layout=bottom-mobile]:w-full data-[layout=bottom-mobile]:rounded-t-[28px]",
      "data-[layout=left]:h-screen data-[layout=left]:w-full data-[layout=left]:rounded-r-[28px]",
      "data-[layout=right]:h-screen data-[layout=right]:w-full data-[layout=right]:rounded-l-[28px]",
      "data-[layout=side-mobile]:h-screen data-[layout=side-mobile]:w-full data-[layout=side-mobile]:rounded-none",
    ].join(" "),
    content:
      "flex min-h-0 flex-col overflow-hidden data-[height=capped]:max-h-[70dvh] data-[height=full]:h-full data-[height=full]:max-h-full",
    body: "min-h-0 w-full flex-1 overflow-y-auto overscroll-contain p-3 pt-0 first:pt-3",
    row: "items-center gap-2.5 p-3 pl-4 data-[columns=2]:flex data-[columns=2]:justify-between data-[columns=3]:grid data-[columns=3]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] data-[sticky=bottom]:sticky data-[sticky=bottom]:bottom-0 data-[sticky=top]:sticky data-[sticky=top]:top-0",
    rowCenter: "flex items-center justify-center",
    rowEnd: "flex min-w-0 items-center justify-end gap-2.5",
    rowStart: "min-w-0",
    title: "truncate text-[15px] font-semibold text-zinc-100",
    closeButton: `relative inline-flex size-8 cursor-pointer items-center justify-center rounded-full ${MUTED} ${WELL}`,
    switcher:
      "flex shrink-0 items-center justify-center gap-2 border-t border-white/10 bg-white/5 p-3",
    switcherButton: `${PILL} cursor-pointer ${MUTED} ${WELL}`,
    switcherCurrent: `${PILL} bg-white/10 ring-1 ring-inset ring-white/20`,
    switcherDivider: "text-xs text-zinc-600",
  },
  styles: {
    backdrop: { zIndex: LAYER.MODAL_BACKDROP },
    dim: { zIndex: LAYER.MODAL_BACKDROP },
    layer: { zIndex: LAYER.MODAL },
    row: { zIndex: LAYER.MODAL_STICKY_HEADER },
  },
  motion: modalMotion,
});
