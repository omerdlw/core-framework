"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";

import {
  DOCK_CARD_LAYOUT,
  DOCK_SURFACE_PHASE,
  HEIGHT_EPSILON,
  VIEWPORT_MARGIN,
} from "../constants";
import {
  findDockItemIndex,
  isSameItem,
  removeAncestorDuplicates,
  removeInactiveLoadingItems,
  reorderItemsWithActiveFirst,
  replaceActiveItem,
} from "../items/pipeline";
import type { ContainerHeightOptions, DockItem } from "../types";

const DEFAULT_CARD_WIDTH = 460;
const DESKTOP_MIN_VIEWPORT_WIDTH = 640;
const DESKTOP_VIEWPORT_GUTTER = 32;
const MOBILE_VIEWPORT_GUTTER = 16;
const DOCK_HEIGHT_CSS_VAR = "--dock-h";

const DEFAULT_CARD_PADDING = DOCK_CARD_LAYOUT.chromeHeight / 2;

const NOT_FOUND_INDEX = -1;

function getViewportMaxHeight(): number {
  if (typeof window === "undefined") return Infinity;
  return window.innerHeight - VIEWPORT_MARGIN;
}

export function getDockCardPadding(padding?: number | null): number {
  return typeof padding === "number" && Number.isFinite(padding) && padding >= 0
    ? padding
    : DEFAULT_CARD_PADDING;
}

export function getDockCardMinHeight(
  isHud = false,
  padding?: number | null,
  fitContent = false,
): number {
  const chrome = getDockCardPadding(padding) * 2;
  if (fitContent) return chrome;
  const base = isHud ? DOCK_CARD_LAYOUT.hudHeight : DOCK_CARD_LAYOUT.baseHeight;
  return base - DOCK_CARD_LAYOUT.chromeHeight + chrome;
}

export function getContainerHeight({
  cardContentHeight,
  fitContent = false,
  isHud = false,
  padding,
}: ContainerHeightOptions): number {
  const chromeHeight = getDockCardPadding(padding) * 2;
  const minCardHeight = getDockCardMinHeight(isHud, padding, fitContent);
  const numericContentHeight = Number(cardContentHeight);

  const nextCardHeight = Math.max(
    minCardHeight,
    (Number.isFinite(numericContentHeight) ? numericContentHeight : 0) +
      chromeHeight,
  );
  return Math.min(nextCardHeight, getViewportMaxHeight());
}

export function getDockCardWidth({
  width,
  fallback,
}: {
  width?: number | string | null;
  fallback?: number | null;
} = {}): number {
  const fallbackWidth =
    typeof fallback === "number" && Number.isFinite(fallback) && fallback > 0
      ? fallback
      : DEFAULT_CARD_WIDTH;

  if (typeof window === "undefined") {
    return width ? Number(width) || fallbackWidth : fallbackWidth;
  }

  const windowWidth = window.innerWidth;
  const isDesktop = windowWidth >= DESKTOP_MIN_VIEWPORT_WIDTH;
  const targetWidth = Number(width);

  if (Number.isFinite(targetWidth) && targetWidth > 0) {
    const gutter = isDesktop ? DESKTOP_VIEWPORT_GUTTER : MOBILE_VIEWPORT_GUTTER;
    return Math.min(targetWidth, Math.max(windowWidth - gutter, 0));
  }

  return Math.min(
    fallbackWidth,
    Math.max(windowWidth - MOBILE_VIEWPORT_GUTTER, 0),
  );
}

export function getObservedHeight(
  entry: ResizeObserverEntry | undefined,
  element: HTMLElement | null,
): number {
  const rawBorderBoxSize = entry?.borderBoxSize as
    readonly ResizeObserverSize[] | ResizeObserverSize | undefined;
  const borderBoxSize = Array.isArray(rawBorderBoxSize)
    ? (rawBorderBoxSize as readonly ResizeObserverSize[])[0]
    : (rawBorderBoxSize as ResizeObserverSize | undefined);
  if (borderBoxSize?.blockSize != null) {
    return Math.round(borderBoxSize.blockSize);
  }
  if (entry?.contentRect?.height != null) {
    return Math.round(entry.contentRect.height);
  }
  return Math.round(element?.offsetHeight || 0);
}

export function hasMeaningfulHeightChange(
  previousHeight: number,
  nextHeight: number,
): boolean {
  return (
    Math.abs(Math.round(nextHeight) - Math.round(previousHeight)) >
    HEIGHT_EPSILON
  );
}

export function publishDockHeightCssVar(
  heightPx: number,
  name: string | false = DOCK_HEIGHT_CSS_VAR,
) {
  if (typeof document === "undefined" || name === false) return;
  document.documentElement.style.setProperty(name, `${Math.round(heightPx)}px`);
}

function isSurfaceShapePhase(phase: string | undefined): boolean {
  return (
    phase === DOCK_SURFACE_PHASE.EXPANDING_BODY ||
    phase === DOCK_SURFACE_PHASE.OPEN ||
    phase === DOCK_SURFACE_PHASE.CLOSING_ANTICIPATION
  );
}

export function getTargetItemWidth(activeItem: DockItem | null) {
  if (!activeItem?.isSurface || isSurfaceShapePhase(activeItem.surfacePhase)) {
    return activeItem?.width;
  }
  return activeItem.restingWidth;
}

function resolveMeasurementState(link: DockItem, isHud: boolean): string {
  if (isHud) return "hud";
  if (link.isLoading) return "loading";
  if (link.isSurface) return `surface-${link.surfacePhase ?? "open"}`;
  return "standard";
}

export function getItemMeasurementKey({
  link,
  expanded,
  isHud = false,
}: {
  link: DockItem;
  expanded: boolean;
  isHud?: boolean;
  isHovered?: boolean;
  isStackHovered?: boolean;
}): string {
  const state = resolveMeasurementState(link, isHud);
  return `${link.path || link.name || "item"}:${state}:${expanded ? "expanded" : "collapsed"}`;
}

export function getRouteMeasurementKey(
  pathname: string | null,
  key: string,
): string {
  return `${pathname || ""}:${key}`;
}

function resolveDisplayActiveIndex(
  activeIndexForDisplay: number,
  reorderedCount: number,
) {
  if (activeIndexForDisplay !== NOT_FOUND_INDEX) return activeIndexForDisplay;
  return reorderedCount > 0 ? 0 : NOT_FOUND_INDEX;
}

function computeDockLayout(
  dockItems: DockItem[] | undefined,
  activeItem: DockItem | null | undefined,
  pathname: string,
) {
  const registeredItems = dockItems || [];
  const registeredIndex = findDockItemIndex(
    registeredItems,
    activeItem ?? null,
    pathname,
  );
  const isHeldOutsideStack =
    registeredIndex === NOT_FOUND_INDEX && Boolean(activeItem?.isRoutePending);
  const items = isHeldOutsideStack
    ? [activeItem!, ...registeredItems]
    : registeredItems;
  const activeIndex = isHeldOutsideStack ? 0 : registeredIndex;
  const itemsWithActiveItem = replaceActiveItem(
    items,
    activeIndex,
    activeItem ?? null,
  );

  const reorderedItems = reorderItemsWithActiveFirst(
    itemsWithActiveItem,
    activeIndex,
  );
  const filteredItems = removeInactiveLoadingItems(
    reorderedItems,
    activeItem ?? null,
  );
  const deduplicatedItems = removeAncestorDuplicates(filteredItems);
  const activeIndexForDisplay = deduplicatedItems.findIndex((item) =>
    isSameItem(item, activeItem),
  );

  return {
    displayItems: deduplicatedItems,
    displayActiveIndex: resolveDisplayActiveIndex(
      activeIndexForDisplay,
      reorderedItems.length,
    ),
  };
}

export function useDockLayout({
  dockItems,
  activeItem,
  pathname: overridePathname,
}: {
  dockItems?: DockItem[];
  activeItem?: DockItem | null;
  pathname?: string;
} = {}) {
  const routePathname = usePathname();
  const pathname = overridePathname || routePathname;

  const { displayItems, displayActiveIndex } = useMemo(
    () => computeDockLayout(dockItems, activeItem, pathname),
    [pathname, dockItems, activeItem],
  );

  return {
    displayItems,
    activeIndex: displayActiveIndex,
  };
}
