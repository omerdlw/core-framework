import { conceal, reveal } from "@omerdlw/base-framework/scene";

import { motion } from "./tokens";

const cubic = ([x1, y1, x2, y2]: readonly number[]) =>
  `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`;

export const sceneEnter = reveal({
  distance: 12,
  duration: motion.durations.slow,
  easing: cubic(motion.easings.emphasized),
  stagger: 0.06,
});

export const sceneExit = conceal({
  distance: 8,
  duration: motion.durations.fast,
  easing: cubic(motion.easings.exit),
});
