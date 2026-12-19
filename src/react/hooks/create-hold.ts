"use client";

import { useEffect } from "react";

import { createStore } from "@/foundation/utils";

import { useStore } from "./use-store";

export interface Hold {
  held(): boolean;
  useHeld(): boolean;
  useHold(active?: boolean): void;
}

const isHeld = (count: number) => count > 0;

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
