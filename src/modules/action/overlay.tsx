"use client";

import { lazy, Suspense } from "react";

import { getActionSettings } from "./settings";
import { useActionShortcuts } from "./shortcuts";

const ActionPalette = lazy(() =>
  import("./palette").then((module) => ({ default: module.ActionPalette })),
);

export function ActionOverlay() {
  useActionShortcuts();
  return getActionSettings().palette ? (
    <Suspense fallback={null}>
      <ActionPalette />
    </Suspense>
  ) : null;
}
