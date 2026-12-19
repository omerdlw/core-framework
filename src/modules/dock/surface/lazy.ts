"use client";

import { useEffect, useState } from "react";

import { report } from "@/foundation/utils";

import type {
  DockActions,
  DockComponent,
  SurfaceDescriptor,
  SurfaceResult,
} from "../types";

type SurfaceOpener = DockActions["openSurface"];

interface LoadedSurface<P> {
  component: DockComponent | null;
  open(
    openSurface: SurfaceOpener,
    props?: P,
    overrides?: Partial<SurfaceDescriptor>,
  ): Promise<SurfaceResult> | undefined;
}

/**
 * A surface whose module loads on first use. `shows` tells whether a stack
 * entry's component belongs to it, once loaded.
 */
export interface LazySurface<P extends object = Record<string, unknown>> {
  open(
    openSurface: SurfaceOpener,
    props?: P,
    overrides?: Partial<SurfaceDescriptor>,
  ): Promise<SurfaceResult | undefined>;
  preload(): Promise<LoadedSurface<P>>;
  shows(component: unknown): boolean;
}

/**
 * Wraps a dynamic import of a module that defines a surface, so the surface's
 * code loads the first time it is opened or preloaded. A failed load is
 * retried on the next call.
 */
export function lazySurface<P extends object = Record<string, unknown>>(
  load: () => Promise<LoadedSurface<P>>,
): LazySurface<P> {
  let pending: Promise<LoadedSurface<P>> | null = null;
  let own: unknown = null;

  const preload = () => {
    pending ??= load().then(
      (surface) => {
        own = surface.component ?? null;
        return surface;
      },
      (error: unknown) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };

  return {
    async open(openSurface, props, overrides) {
      const surface = await preload();
      return surface.open(openSurface, props, overrides);
    },
    preload,
    shows: (component) => own !== null && component === own,
  };
}

const INTENT_EVENTS = [
  "pointermove",
  "pointerdown",
  "keydown",
  "touchstart",
  "focusin",
] as const;

/**
 * Preloads the surfaces on the user's first sign of intent on `target`
 * (pointer, key, touch or focus). Returns a function that stops listening.
 */
export function preloadOnIntent(
  surfaces: readonly { preload(): Promise<unknown> }[],
  target: EventTarget,
): () => void {
  const options = { capture: true, passive: true };
  const stop = () => {
    for (const type of INTENT_EVENTS) {
      target.removeEventListener(type, warm, options);
    }
  };
  function warm() {
    stop();
    for (const surface of surfaces) {
      surface.preload().catch((error: unknown) => {
        report("Surface preload", error, "warn");
      });
    }
  }
  for (const type of INTENT_EVENTS) {
    target.addEventListener(type, warm, options);
  }
  return stop;
}

/**
 * Preloads the given surfaces on the user's first sign of intent in the
 * window, for as long as the component is mounted.
 */
export function useSurfacePreload(
  ...surfaces: readonly { preload(): Promise<unknown> }[]
): void {
  const [initial] = useState(() => surfaces);
  useEffect(() => preloadOnIntent(initial, window), [initial]);
}
