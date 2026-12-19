"use client";

import { useEffect } from "react";

import { createStore } from "@/foundation/utils";

import { useStore } from "./use-store";

/**
 * A counted flag: true while at least one component holds it.
 */
export interface Hold {
  held(): boolean;
  useHeld(): boolean;
  useHold(active?: boolean): void;
}

const isHeld = (count: number) => count > 0;

/**
 * Creates a counted flag that components take with `useHold` and read with
 * `useHeld`.
 */
export function createHold(): Hold {
  const count = createStore(0);

  const take = () => {
    count.publish((current) => current + 1);
    let taken = true;
    return () => {
      if (!taken) return;
      taken = false;
      count.publish((current) => current - 1);
    };
  };

  return {
    held: () => isHeld(count.getSnapshot()),
    useHeld: () => useStore(count, isHeld),
    useHold: (active = true) => {
      useEffect(() => (active ? take() : undefined), [active]);
    },
  };
}
