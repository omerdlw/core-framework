"use client";

import { ThemeSpinner } from "@/react/theme";

import { SPINNER_SIZE } from "./constants";
import { useLoadingOverlayModel } from "./hooks";

export function LoadingOverlay() {
  const { skeleton, isVisible, theme } = useLoadingOverlayModel();
  if (!isVisible) return null;
  return (
    <div
      className={theme.slots.overlay}
      aria-label="Loading"
      aria-busy="true"
      role="status"
      style={theme.styles.overlay}
    >
      {skeleton || <ThemeSpinner size={SPINNER_SIZE} />}
    </div>
  );
}
