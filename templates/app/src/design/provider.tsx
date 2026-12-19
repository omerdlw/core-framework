"use client";

import {
  type ThemeComponents,
  ThemeProvider,
} from "@omerdlw/base-framework/theme";
import type { ReactNode } from "react";

import { Button } from "./components/button";
import { Icon } from "./components/icon";
import { Spinner } from "./components/spinner";
import { Tooltip } from "./components/tooltip";
import { FRAMEWORK_ICONS } from "./icons";
import { motion } from "./motion/tokens";
import { THEMES } from "./themes";

const COMPONENTS: ThemeComponents = Object.freeze({
  Button,
  Icon,
  Spinner,
  Tooltip,
});

export function DesignProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      components={COMPONENTS}
      icons={FRAMEWORK_ICONS}
      motion={motion}
      themes={THEMES}
    >
      {children}
    </ThemeProvider>
  );
}
