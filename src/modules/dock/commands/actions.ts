"use client";

import { useMemo } from "react";

import {
  type ActionEntry,
  formatShortcut,
  useActionEntries,
  useRunAction,
} from "@/modules/action";

import type { DockActionDescriptor } from "../types";

const ACTION_KEY_PREFIX = "action:";

function tooltipOf(entry: ActionEntry): string {
  const shortcut = entry.shortcuts[0];
  return shortcut
    ? `${entry.label} (${formatShortcut(shortcut)})`
    : entry.label;
}

export function useActionCommands(
  registered: DockActionDescriptor[],
): DockActionDescriptor[] {
  const entries = useActionEntries("dock");
  const run = useRunAction();
  return useMemo(() => {
    if (entries.length === 0) return registered;
    const commands = entries.map((entry): DockActionDescriptor => ({
      disabled: !entry.isEnabled(),
      icon: entry.icon,
      key: `${ACTION_KEY_PREFIX}${entry.id}`,
      label: entry.label,
      onClick: (event) => {
        void run(entry.id, {
          event: event?.nativeEvent ?? null,
          source: "dock",
        });
      },
      order: entry.order,
      tooltip: tooltipOf(entry),
    }));
    return [...registered, ...commands];
  }, [entries, registered, run]);
}
