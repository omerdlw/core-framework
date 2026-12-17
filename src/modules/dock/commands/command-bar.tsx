"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { isValidElement, useLayoutEffect, useRef, useState } from "react";

import { isObject, toArray } from "@/foundation/utils";
import { ThemeTooltip } from "@/react/theme";

import { renderIconNode } from "../card/icon";
import { isActiveSurfaceInProgress } from "../card/model";
import {
  DOCK_COMPOSITOR_STYLE,
  getDockActionMotionProps,
  useDockMotion,
} from "../motion";
import { useDockTheme } from "../theme";
import type { DockActionDescriptor, DockItem } from "../types";
import type { DockCommandEntry } from "./registry";

function DockCommand({
  action,
  hasBanner,
}: {
  action: DockCommandEntry;
  hasBanner: boolean;
}) {
  const dockMotion = useDockMotion();
  const theme = useDockTheme();
  return (
    <ThemeTooltip
      className={theme.slots.commandTooltip}
      sideOffset={6}
      text={action.tooltip ?? undefined}
    >
      <motion.button
        {...getDockActionMotionProps(dockMotion, { disabled: action.disabled })}
        data-banner={hasBanner}
        className={theme.slots.command}
        onClick={(event) => {
          event.stopPropagation();
          action.onClick?.(event);
        }}
        type="button"
        disabled={action.disabled}
        aria-label={action.tooltip ?? undefined}
      >
        {renderIconNode(action.icon, 16)}

        <AnimatePresence mode="popLayout">
          {action.badge && (
            <motion.span
              key={action.badge}
              variants={dockMotion.variants.badge}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={dockMotion.transitions.badge}
              className={theme.slots.commandBadge}
            >
              {action.badge}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </ThemeTooltip>
  );
}

export function DockCommandBar({
  activeItem,
  contextCommands = [],
  hasBanner = false,
}: {
  activeItem?: DockItem | null;
  contextCommands?: DockActionDescriptor[];
  hasBanner?: boolean;
}) {
  const dockMotion = useDockMotion();
  const { actions, isExiting, handleExitComplete } = useDockCommandBarModel({
    activeItem,
    contextCommands,
    hasBanner,
  });
  const theme = useDockTheme();
  const bar = useRef<HTMLDivElement>(null);
  const size = useRef<{ width: number; height: number } | null>(null);
  const leaving = actions.length === 0 && isExiting;

  /*
   * A command that leaves is taken out of the flow (popLayout) and kept where
   * it stood, measured against the bar. When every command leaves at once, as
   * when a surface opens, nothing is left in the bar: it shrank to nothing at
   * the end of the row, and the leaving commands, placed against it, leapt
   * there, whole, then faded. The bar keeps the room its commands had until
   * they are gone.
   */
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    if (leaving && size.current) {
      element.style.width = `${size.current.width}px`;
      element.style.height = `${size.current.height}px`;
      return;
    }
    element.style.width = "";
    element.style.height = "";
    if (actions.length > 0)
      size.current = {
        width: element.offsetWidth,
        height: element.offsetHeight,
      };
  });

  if (actions.length === 0 && !isExiting) return null;
  return (
    <div ref={bar} className={theme.slots.commandBar}>
      <AnimatePresence mode="popLayout" onExitComplete={handleExitComplete}>
        {actions.map((action, index) => (
          <motion.div
            key={
              action.key ||
              (typeof action.icon === "string" ? action.icon : null) ||
              `dock-action-${index}`
            }
            variants={dockMotion.variants.commandBar}
            style={{ ...DOCK_COMPOSITOR_STYLE, willChange: "transform" }}
            custom={index}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <DockCommand action={action} hasBanner={hasBanner} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function resolveDockCommands({
  activeItem,
  contextCommands = [],
}: {
  activeItem?: DockItem | null;
  contextCommands?: DockActionDescriptor[];
} = {}) {
  if (isActionlessDockItem(activeItem)) return [];

  const extendedCommands = normalizeToolbarActions(activeItem?.actions);
  const dynamicContextCommands = normalizeToolbarActions(contextCommands);
  const mergedCommands = [...extendedCommands, ...dynamicContextCommands];

  if (activeItem?.isStatus && !isStatusToolbarActionAllowed(activeItem)) {
    return [];
  }

  return sortToolbarActionsByOrder(getVisibleToolbarActions(mergedCommands));
}

function useDockCommandBarModel({
  activeItem,
  contextCommands = [],
}: {
  activeItem?: DockItem | null;
  contextCommands?: DockActionDescriptor[];
  hasBanner?: boolean;
}) {
  const actions = resolveDockCommands({ activeItem, contextCommands });
  const pathname = usePathname();
  const currentPath =
    pathname ||
    activeItem?.path ||
    activeItem?.name ||
    activeItem?.id ||
    "root";
  const [isExiting, setIsExiting] = useState(false);
  const [prevActionsCount, setPrevActionsCount] = useState(actions.length);
  if (actions.length !== prevActionsCount) {
    if (actions.length === 0 && prevActionsCount > 0) {
      setIsExiting(true);
    }
    setPrevActionsCount(actions.length);
  }
  const handleExitComplete = () => {
    if (actions.length === 0) setIsExiting(false);
  };

  return { actions, currentPath, isExiting, handleExitComplete };
}

function normalizeToolbarActions(actions: unknown): DockCommandEntry[] {
  const arrayActions = toArray(actions);
  const normalized: DockCommandEntry[] = [];

  for (let i = 0; i < arrayActions.length; i++) {
    const action = arrayActions[i];
    if (isObject(action) && !isValidElement(action)) {
      const descriptor = action as DockActionDescriptor;
      normalized.push({ key: descriptor.key ?? `action-${i}`, ...descriptor });
    }
  }
  return normalized;
}

function getVisibleToolbarActions(
  actions: DockCommandEntry[],
): DockCommandEntry[] {
  return actions.filter((action) => action.visible !== false);
}

function sortToolbarActionsByOrder(
  actions: DockCommandEntry[],
): DockCommandEntry[] {
  return [...actions].sort(
    (left, right) => (right.order ?? 0) - (left.order ?? 0),
  );
}

function isActionlessDockItem(
  activeItem: DockItem | null | undefined,
): boolean {
  return Boolean(
    activeItem?.isNotFound ||
    activeItem?.path === "not-found" ||
    activeItem?.isMasked ||
    isActiveSurfaceInProgress(activeItem),
  );
}

function isStatusToolbarActionAllowed(
  activeItem: DockItem | null | undefined,
): boolean {
  return (
    activeItem?.type === "APP_ERROR" ||
    activeItem?.type === "API_ERROR" ||
    activeItem?.type === "GUARD"
  );
}
