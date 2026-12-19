import { errorTheme } from "@omerdlw/base-framework/error";
import { loadingTheme } from "@omerdlw/base-framework/loading";
import { defineTheme } from "@omerdlw/base-framework/theme";

import { LAYER } from "../layers";

export const errorThemeConfig = defineTheme(errorTheme, {
  slots: {
    screen:
      "flex h-screen w-screen flex-col items-center justify-center gap-3 bg-zinc-950 text-zinc-100",
    icon: "flex size-12 items-center justify-center rounded-full bg-white/5 text-lg font-bold ring-1 ring-inset ring-white/20",
    title: "text-xl font-semibold",
    retryButton:
      "h-10 cursor-pointer rounded-full bg-zinc-100 px-5 text-sm font-medium text-zinc-950 hover:bg-white",
  },
});

export const loadingThemeConfig = defineTheme(loadingTheme, {
  slots: {
    overlay:
      "fixed inset-0 flex items-center justify-center bg-zinc-950/60 text-zinc-100",
  },
  styles: {
    overlay: { zIndex: LAYER.LOADING },
  },
});
