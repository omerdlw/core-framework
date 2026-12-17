"use client";

import { type RefObject, useEffect, useEffectEvent, useRef } from "react";

import {
  DOCK_FOCUS_RESTORE_BLOCKED_REASONS,
  DOCK_FOCUSABLE_SELECTOR,
} from "../constants";
import type { DockActions, DockItem } from "../types";

const NO_FOCUSED_INDEX = -1;

export function blurActiveElement(): void {
  if (typeof document === "undefined") return;
  const activeElement = document.activeElement as HTMLElement | null;
  if (activeElement && typeof activeElement.blur === "function") {
    activeElement.blur();
  }
}

function closestMatches(target: unknown, selector: string): boolean {
  const element = target as Partial<Element> | null | undefined;
  return Boolean(
    element &&
    typeof element.closest === "function" &&
    element.closest(selector),
  );
}

export function isInteractiveTarget(target: unknown): boolean {
  return closestMatches(
    target,
    'button, a, input, textarea, select, [role="button"], [tabindex]:not([tabindex="-1"])',
  );
}

export function isEditableDockTarget(target: unknown): boolean {
  return closestMatches(
    target,
    'input, textarea, select, [contenteditable="true"]',
  );
}

function getDockFocusableElements(
  container: HTMLElement | null,
): HTMLElement[] {
  if (!container || typeof container.querySelectorAll !== "function") return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(DOCK_FOCUSABLE_SELECTOR),
  ).filter((element) => {
    // A roving group's unchosen items are not Tab stops.
    if (
      !element ||
      element.tabIndex === -1 ||
      element.getAttribute("aria-hidden") === "true"
    )
      return false;
    const style =
      typeof window !== "undefined" ? window.getComputedStyle(element) : null;
    return (
      style?.display !== "none" &&
      style?.visibility !== "hidden" &&
      style?.pointerEvents !== "none"
    );
  });
}

/** The controls above the deck belong to the surface below them. */
function getDockControls(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-dock-controls]");
}

/**
 * Where Tab goes when it would leave a surface or its controls, which are one
 * loop: controls first, as they are drawn first. Null when the browser's own
 * next stop is already the right one.
 */
export function getDockTabStop<T>(
  controls: readonly T[],
  surface: readonly T[],
  active: T | null,
  backward: boolean,
  onSurfaceItself = false,
): T | null {
  const head = controls[0] ?? surface[0] ?? null;
  const tail = surface.at(-1) ?? controls.at(-1) ?? null;

  if (backward) {
    if (onSurfaceItself || (surface.length > 0 && active === surface[0])) {
      return controls.at(-1) ?? tail;
    }
    return active === head ? tail : null;
  }
  if (controls.length > 0 && active === controls.at(-1)) {
    return surface[0] ?? head;
  }
  return active === tail ? head : null;
}

export function focusDockElement(element: HTMLElement | null): boolean {
  if (!element || typeof element.focus !== "function") return false;
  try {
    element.focus({ preventScroll: true });
    return document.activeElement === element;
  } catch {
    return false;
  }
}

export function shouldRestoreDockFocus(result: unknown): boolean {
  const blockedReason = (result as { blockedReason?: unknown } | null)
    ?.blockedReason;
  return (
    !result ||
    !(DOCK_FOCUS_RESTORE_BLOCKED_REASONS as readonly unknown[]).includes(
      blockedReason,
    )
  );
}

export function useDockKeyboard({
  expanded,
  focusedIndex,
  isOverlayActive,
  navigate,
  dockItems,
  setExpanded,
  setFocusedIndex,
}: {
  expanded: boolean;
  focusedIndex: number;
  isOverlayActive: boolean;
  navigate: DockActions["navigate"];
  dockItems: DockItem[];
  setExpanded: (expanded: boolean) => void;
  setFocusedIndex: (update: number | ((current: number) => number)) => void;
}) {
  // An effect event: the listener below reads the latest props without
  // re-subscribing on every change.
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      isEditableDockTarget(event.target) ||
      isInteractiveTarget(event.target)
    ) {
      return;
    }
    if (isOverlayActive || !expanded) return;

    const { key } = event;
    if (key === "Escape") {
      event.preventDefault();
      setExpanded(false);
      return;
    }
    if (key === "Enter" && focusedIndex !== NO_FOCUSED_INDEX) {
      event.preventDefault();
      const focusedItem = dockItems[focusedIndex];
      if (focusedItem?.path) {
        void navigate(focusedItem.path, { item: focusedItem });
      }
      return;
    }

    if (dockItems.length === 0) return;

    if (key === "ArrowDown") {
      event.preventDefault();
      setFocusedIndex((current) =>
        current < dockItems.length - 1 ? current + 1 : 0,
      );
      return;
    }
    if (key === "ArrowUp") {
      event.preventDefault();
      setFocusedIndex((current) =>
        current > 0 ? current - 1 : dockItems.length - 1,
      );
    }
  });

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded]);
}

export function useDockFocusTrap({
  containerRef,
  enabled = true,
  onDismiss = null,
}: {
  containerRef: RefObject<HTMLElement | null>;
  enabled?: boolean;
  onDismiss?: (() => void) | null;
}) {
  const hasAutoFocusedRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      hasAutoFocusedRef.current = false;
      return;
    }

    const container = containerRef?.current;
    if (!container) return;

    const focusFrameId = window.requestAnimationFrame(() => {
      if (hasAutoFocusedRef.current) return;
      hasAutoFocusedRef.current = true;

      const preferredTarget = container.querySelector("[data-dock-autofocus]");
      const target =
        preferredTarget instanceof HTMLElement
          ? preferredTarget
          : getDockFocusableElements(container)[0] || container;
      focusDockElement(target);
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        typeof onDismiss === "function"
      ) {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
        return;
      }

      if (event.key !== "Tab") return;

      const surface = getDockFocusableElements(container);
      const controls = getDockFocusableElements(getDockControls());
      if (surface.length === 0 && controls.length === 0) {
        event.preventDefault();
        focusDockElement(container);
        return;
      }

      const active = document.activeElement as HTMLElement | null;
      const stop = getDockTabStop(
        controls,
        surface,
        active,
        event.shiftKey,
        active === container ||
          Boolean(active?.hasAttribute("data-dock-autofocus")),
      );
      if (!stop) return;
      event.preventDefault();
      focusDockElement(stop);
    };

    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof Node) ||
        container.contains(target) ||
        getDockControls()?.contains(target)
      ) {
        return;
      }

      if (
        target instanceof Element &&
        target.closest('[role="dialog"][aria-modal="true"]')
      ) {
        return;
      }

      const firstElement = getDockFocusableElements(container)[0] || container;
      focusDockElement(firstElement);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);
    return () => {
      window.cancelAnimationFrame(focusFrameId);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [containerRef, enabled, onDismiss]);
}
