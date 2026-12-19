"use client";

import { useMemo } from "react";

import {
  formatShortcut,
  useActionEntries,
  useRunAction,
} from "@/modules/action";

import type { ContextMenuResolvedItem } from "./types";

const ACTION_KEY_PREFIX = "action:";
const ACTION_SEPARATOR: ContextMenuResolvedItem = Object.freeze({
  key: `${ACTION_KEY_PREFIX}separator`,
  type: "separator",
});

export function useActionMenuItems(): () => ContextMenuResolvedItem[] {
  const entries = useActionEntries("menu");
  const run = useRunAction();
  return useMemo(
    () => () =>
      entries.map((entry): ContextMenuResolvedItem => ({
        closeOnSelect: true,
        danger: entry.danger,
        disabled: !entry.isEnabled(),
        icon: entry.icon,
        key: `${ACTION_KEY_PREFIX}${entry.id}`,
        label: entry.label,
        onSelect: () => {
          void run(entry.id, { source: "menu" });
        },
        shortcut: entry.shortcuts[0]
          ? formatShortcut(entry.shortcuts[0])
          : null,
        type: "action",
      })),
    [entries, run],
  );
}

export function withActionItems(
  items: ContextMenuResolvedItem[],
  extra: ContextMenuResolvedItem[],
): ContextMenuResolvedItem[] {
  if (extra.length === 0) return items;
  if (items.length === 0) return extra;
  return [...items, ACTION_SEPARATOR, ...extra];
}
