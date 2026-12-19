"use client";

import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useLayoutEffect, useRef } from "react";

import { DockCommandBar } from "../commands/command-bar";
import { DOCK_COMPOSITOR_STYLE, useDockMotion } from "../motion";
import { useDockTheme } from "../theme";
import type { DockCompactProps, DockItem } from "../types";
import { DockIcon } from "./icon";
import { stopPropagationOnly } from "./model";

function statusLine(item: DockItem | null | undefined): string | null {
  if (!item?.isStatus) return null;
  const text = (value: unknown) =>
    typeof value === "string" && value.trim() ? value : null;
  return text(item.description) ?? text(item.title);
}

function CompactAction({ action }: { action: ReactNode }) {
  const theme = useDockTheme();
  return (
    <div className={theme.slots.compactActions} onClick={stopPropagationOnly}>
      {action}
    </div>
  );
}

export function DockCompact({
  action = null,
  activeItem,
  contextCommands,
  onWidthChange,
}: DockCompactProps) {
  const dockMotion = useDockMotion();
  const theme = useDockTheme();
  const rowRef = useRef<HTMLDivElement>(null);
  const line = statusLine(activeItem);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const size = entry?.borderBoxSize?.[0]?.inlineSize;
      if (typeof size === "number") onWidthChange(Math.ceil(size));
    });
    observer.observe(row);
    return () => {
      observer.disconnect();
      onWidthChange(0);
    };
  }, [onWidthChange]);

  const view = line ? (
    <motion.div
      key={`status:${line}`}
      role="status"
      className={theme.slots.compactView}
      style={DOCK_COMPOSITOR_STYLE}
      variants={dockMotion.variants.compact}
      initial="hidden"
      animate="visible"
      exit="exit"
      transition={dockMotion.transitions.headerSwap}
    >
      <span className={theme.slots.compactStatus}>
        {activeItem?.icon ? (
          <span className={theme.slots.compactStatusIcon}>
            <DockIcon animated={false} icon={activeItem.icon} />
          </span>
        ) : null}
        <span className={theme.slots.compactStatusText}>{line}</span>
      </span>
      {action ? <CompactAction action={action} /> : null}
    </motion.div>
  ) : (
    <motion.div
      key={action ? "page:action" : "page"}
      className={theme.slots.compactView}
      style={DOCK_COMPOSITOR_STYLE}
      variants={dockMotion.variants.compact}
      initial="hidden"
      animate="visible"
      exit="exit"
      transition={dockMotion.transitions.headerSwap}
    >
      {action ? (
        <>
          <CompactAction action={action} />
          <span aria-hidden="true" className={theme.slots.compactDivider} />
        </>
      ) : null}
      <DockCommandBar
        activeItem={activeItem}
        contextCommands={contextCommands}
      />
    </motion.div>
  );

  return (
    <div className={theme.slots.compactFrame}>
      <div ref={rowRef} className={theme.slots.compact}>
        <AnimatePresence mode="wait" initial={false}>
          {view}
        </AnimatePresence>
      </div>
    </div>
  );
}
