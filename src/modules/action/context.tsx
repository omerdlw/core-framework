"use client";

import { type ReactNode, useState } from "react";

import { getOrCreateGlobalContext } from "@/core/kernel";
import { createStore, report } from "@/foundation/utils";

import { EMPTY_ACTION_STATE } from "./constants";
import { latestById } from "./state";
import type {
  ActionActions,
  ActionEntry,
  ActionRunContext,
  ActionRuntime,
  ActionState,
} from "./types";

export const ActionContext = getOrCreateGlobalContext<ActionRuntime | null>(
  "ActionContext",
  null,
);

export const NOOP_ACTION_STORE = createStore<ActionState>(EMPTY_ACTION_STATE);

export function createActionRuntime(): ActionRuntime {
  const store = createStore<ActionState>(EMPTY_ACTION_STATE, {
    freezeSnapshots: false,
  });
  let registrations: readonly ActionEntry[] = [];

  const publishEntries = () => {
    store.setState({ entries: latestById(registrations) });
  };

  const setPalette = (paletteOpen: boolean) => {
    if (store.getSnapshot().paletteOpen !== paletteOpen) {
      store.setState({ paletteOpen });
    }
  };

  const actions: ActionActions = {
    closePalette: () => setPalette(false),
    openPalette: () => setPalette(true),
    register: (entries) => {
      if (entries.length === 0) return () => {};
      registrations = [...registrations, ...entries];
      publishEntries();
      return () => {
        const removed = new Set(entries);
        registrations = registrations.filter((entry) => !removed.has(entry));
        publishEntries();
      };
    },
    run: async (id, context = {}) => {
      const entry = store.getSnapshot().entries.find((item) => item.id === id);
      if (!entry || !entry.isVisible() || !entry.isEnabled()) return false;
      const runContext: ActionRunContext = {
        event: context.event ?? null,
        source: context.source ?? "call",
      };
      try {
        await entry.run(runContext);
        return true;
      } catch (error) {
        report(`Action "${id}"`, error);
        return false;
      }
    },
    togglePalette: () => setPalette(!store.getSnapshot().paletteOpen),
  };

  return { actions: Object.freeze(actions), store };
}

export function ActionProvider({ children }: { children?: ReactNode }) {
  const [runtime] = useState(createActionRuntime);
  return <ActionContext value={runtime}>{children}</ActionContext>;
}
