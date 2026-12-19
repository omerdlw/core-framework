import { notificationTheme } from "@omerdlw/base-framework/notification";
import { defineTheme } from "@omerdlw/base-framework/theme";

import { LAYER } from "../layers";
import { notificationMotion } from "../motion/notification";
import { SHELL } from "../tones";

export const notificationThemeConfig = defineTheme(notificationTheme, {
  slots: {
    layer:
      "pointer-events-none fixed inset-x-0 bottom-2 mx-auto flex w-full max-w-96 flex-col items-center justify-center px-4",
    toast: `pointer-events-auto flex h-10 w-full cursor-pointer items-center justify-center rounded-full px-5 select-none ${SHELL}`,
    toastDocked: "absolute inset-x-0 top-[calc(100%+6px)] z-20",
    toastMessage: "truncate text-center text-xs font-medium text-zinc-100",
  },
  styles: {
    layer: { zIndex: LAYER.NOTIFICATION },
  },
  motion: notificationMotion,
});
