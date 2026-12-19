import type { ActionMotion } from "@omerdlw/base-framework/action";

import { motion, tween } from "./tokens";

const { durations, easings } = motion;

export const actionMotion: ActionMotion = {
  backdrop: {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: tween(durations.fast, easings.enter) },
    exit: { opacity: 0, transition: tween(durations.micro, easings.exit) },
  },
  palette: {
    hidden: { opacity: 0, transform: "translate3d(0, -8px, 0) scale(0.98)" },
    visible: {
      opacity: 1,
      transform: "translate3d(0, 0px, 0) scale(1)",
      transition: tween(durations.base, easings.emphasized),
    },
    exit: {
      opacity: 0,
      transform: "translate3d(0, -4px, 0) scale(0.99)",
      transition: tween(durations.micro, easings.exit),
    },
  },
};
