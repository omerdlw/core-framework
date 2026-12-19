"use client";

import { useEffect } from "react";

import { isBrowser } from "@/foundation/utils";
import { isEditableTarget, matchesHotkey } from "@/react/hooks";

import { useActionRuntime } from "./hooks";
import { getActionSettings } from "./settings";
import { toShortcuts } from "./state";
import type { ActionEntry, ActionRuntime } from "./types";

const MODIFIER_PATTERN =
  /(^|\+)\s*(mod|cmd|meta|ctrl|control|alt|option)\s*\+/i;

function allowedIn(event: KeyboardEvent, combo: string): boolean {
  return !isEditableTarget(event.target) || MODIFIER_PATTERN.test(combo);
}

function findShortcut(
  entries: readonly ActionEntry[],
  event: KeyboardEvent,
): ActionEntry | null {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    if (
      entry.shortcuts.some(
        (combo) => allowedIn(event, combo) && matchesHotkey(event, combo),
      ) &&
      entry.isVisible() &&
      entry.isEnabled()
    ) {
      return entry;
    }
  }
  return null;
}

export function handleActionKey(
  runtime: ActionRuntime,
  event: KeyboardEvent,
): boolean {
  if (event.defaultPrevented || event.isComposing) return false;
  const settings = getActionSettings();
  const state = runtime.store.getSnapshot();
  const paletteKeys = settings.palette
    ? toShortcuts(settings.paletteShortcut)
    : [];
  if (paletteKeys.some((combo) => matchesHotkey(event, combo))) {
    event.preventDefault();
    runtime.actions.togglePalette();
    return true;
  }
  if (state.paletteOpen) return false;
  const entry = findShortcut(state.entries, event);
  if (!entry) return false;
  event.preventDefault();
  void runtime.actions.run(entry.id, { event, source: "shortcut" });
  return true;
}

export function useActionShortcuts(): void {
  const runtime = useActionRuntime();
  useEffect(() => {
    if (!isBrowser) return;
    const onKeyDown = (event: KeyboardEvent) => {
      handleActionKey(runtime, event);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [runtime]);
}
