"use client";

import { useSyncExternalStore } from "react";

const subscribeNothing = () => () => {};
const onClient = () => true;

export function useClientValue<T>(read: () => T, serverValue: T): T {
  return useSyncExternalStore(subscribeNothing, read, () => serverValue);
}

export function useIsClient(): boolean {
  return useClientValue(onClient, false);
}

const readBody = () => document.body;

export function usePortalTarget(): HTMLElement | null {
  return useClientValue<HTMLElement | null>(readBody, null);
}
