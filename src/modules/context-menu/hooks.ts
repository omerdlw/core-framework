"use client";

import { usePathname } from "next/navigation";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  type RegistryMetadata,
  useModuleRegistration,
  useRegistryEntries,
} from "@/core/kernel";
import {
  type DockItem,
  type DockState,
  useOptionalDockState,
} from "@/modules/dock";
import { useRequiredContext, useStore } from "@/react/hooks";
import { useTheme } from "@/react/theme";

import { useActionMenuItems, withActionItems } from "./actions";
import { contextMenuTheme } from "./constants";
import { ContextMenuContext } from "./context";
import {
  getNextActiveIndex,
  isScrollLockKey,
  joinClassNames,
  positionMenu,
} from "./dom";
import {
  resolveContextMenuPageMeta,
  resolveMenuHeader,
  safeInvoke,
} from "./items";
import { createMenuContext, prepareMenu, resolveContextMenu } from "./resolver";
import type {
  ContextMenuActions,
  ContextMenuClassNames,
  ContextMenuConfig,
  ContextMenuContextApi,
  ContextMenuContextValue,
  ContextMenuPageConfig,
  ContextMenuPosition,
  ContextMenuResolvedItem,
  ContextMenuState,
  ContextMenuThemeSlot,
} from "./types";

export function useContextMenuRegistration(
  config: ContextMenuPageConfig | null | undefined,
  options?: RegistryMetadata & { enabled?: boolean },
): void {
  useModuleRegistration("contextMenu", config, options);
}

export function useContextMenu(
  config?: Partial<ContextMenuConfig> | null,
  options?: RegistryMetadata & { enabled?: boolean },
): ContextMenuContextApi {
  useContextMenuRegistration(config || null, options);
  const { actions, store } = useRequiredContext(
    ContextMenuContext,
    "useContextMenu",
    "ContextMenuProvider",
  );
  const state = useStore(store);

  return useMemo<ContextMenuContextApi>(() => {
    const ctx = { ...state, ...actions };
    if (!config) return ctx;
    return {
      ...ctx,
      bind: (payload?: unknown, configOverride?: Partial<ContextMenuConfig>) =>
        actions.bind(payload, { ...config, ...configOverride }),
    };
  }, [actions, config, state]);
}

export function useContextMenuActions(): ContextMenuActions {
  return useRequiredContext(
    ContextMenuContext,
    "useContextMenuActions",
    "ContextMenuProvider",
  ).actions;
}

export function useContextMenuState(): ContextMenuState {
  const { store } = useRequiredContext(
    ContextMenuContext,
    "useContextMenuState",
    "ContextMenuProvider",
  );
  return useStore(store);
}

function mergeSlotClasses(
  slots: Record<ContextMenuThemeSlot, string>,
  overrides?: ContextMenuClassNames | null,
): Record<ContextMenuThemeSlot, string> {
  const extra = overrides ?? {};
  const merged = { ...slots };
  for (const slot of Object.keys(merged) as ContextMenuThemeSlot[]) {
    merged[slot] = joinClassNames(slots[slot], extra[slot]);
  }
  return merged;
}

interface ContextMenuContentModelOptions {
  config: ContextMenuConfig;
  items: ContextMenuResolvedItem[];
  menuContext: ContextMenuContextValue;
  onClose: () => void;
  position: ContextMenuPosition;
}

function selectDockPageCard(dock: DockState): DockItem | null {
  const card = dock.activeItem;
  return card && !card.isSurface ? card : null;
}

const ACTION_ONLY_MENU: ContextMenuConfig = Object.freeze({});

export function useContextMenuListener(): void {
  const menus = useRegistryEntries<"contextMenu", ContextMenuConfig>(
    "contextMenu",
  );
  const dockCard = useOptionalDockState(selectDockPageCard);
  const { openMenu } = useContextMenuActions();
  const pathname = usePathname();
  const actionItems = useActionMenuItems();

  useEffect(() => {
    const handleContextMenu = (event: MouseEvent) => {
      const match = resolveContextMenu(menus, pathname || undefined, event);
      const extra = match?.config.actions === false ? [] : actionItems();
      if (!match && extra.length === 0) return;

      const page = resolveContextMenuPageMeta(dockCard, pathname || "");
      const base = match
        ? match.context
        : createMenuContext(event, pathname || undefined);
      const context = page ? { ...base, page } : base;
      const config = match ? match.config : ACTION_ONLY_MENU;
      const prepared = match
        ? prepareMenu(config, context, event)
        : { context, items: [] };
      if (!prepared) return;

      event.preventDefault();
      event.stopPropagation();

      openMenu({
        config,
        context: prepared.context,
        items: withActionItems(prepared.items, extra),
        position: { x: event.clientX, y: event.clientY },
      });
    };

    document.addEventListener("contextmenu", handleContextMenu, true);
    return () =>
      document.removeEventListener("contextmenu", handleContextMenu, true);
  }, [actionItems, dockCard, menus, openMenu, pathname]);
}

export function useMenuDismissal(
  menuRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  useEffect(() => {
    const preventScroll = (event: Event) => event.preventDefault();
    const listenerOptions = { capture: true, passive: false };

    const handleInteraction = (event: MouseEvent | KeyboardEvent) => {
      const isInside = menuRef.current?.contains(event.target as Node);
      if (event.type === "keydown") {
        if ((event as KeyboardEvent).key === "Escape") onClose();
        if (!isInside && isScrollLockKey(event as KeyboardEvent)) {
          event.preventDefault();
        }
      } else if (!isInside) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleInteraction, true);
    document.addEventListener("keydown", handleInteraction, true);
    window.addEventListener("wheel", preventScroll, listenerOptions);
    window.addEventListener("touchmove", preventScroll, listenerOptions);

    return () => {
      document.removeEventListener("mousedown", handleInteraction, true);
      document.removeEventListener("keydown", handleInteraction, true);
      window.removeEventListener("wheel", preventScroll, true);
      window.removeEventListener("touchmove", preventScroll, true);
    };
  }, [menuRef, onClose]);
}

export function useContextMenuContentModel({
  config,
  items,
  menuContext,
  onClose,
  position,
}: ContextMenuContentModelOptions) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const theme = useTheme(contextMenuTheme);
  const classes = useMemo(
    () => mergeSlotClasses(theme.slots, config.classNames),
    [config.classNames, theme.slots],
  );
  const header = useMemo(
    () => resolveMenuHeader(config, menuContext),
    [config, menuContext],
  );
  const [activeIndex, setActiveIndex] = useState(-1);
  const [prevItems, setPrevItems] = useState(items);
  if (items !== prevItems) {
    setPrevItems(items);
    setActiveIndex(-1);
  }
  useLayoutEffect(() => {
    itemRefs.current = [];
    positionMenu(menuRef.current, position);
  }, [header, items, position]);
  useEffect(() => {
    const target =
      activeIndex < 0 ? menuRef.current : itemRefs.current[activeIndex];
    target?.focus({ preventScroll: true });
  }, [activeIndex]);
  useMenuDismissal(menuRef, onClose);
  const handleItemSelect = useCallback(
    (
      item: ContextMenuResolvedItem,
      event: ReactMouseEvent | ReactKeyboardEvent,
    ) => {
      event.preventDefault();
      event.stopPropagation();
      if (item.disabled) return;

      safeInvoke(item.onSelect || item.onClick, event, menuContext);
      if (item.closeOnSelect !== false) onClose();
    },
    [menuContext, onClose],
  );
  const handleMenuKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) =>
        getNextActiveIndex(items, current, direction),
      );
    } else if (
      (event.key === "Enter" || event.key === " ") &&
      items[activeIndex]
    ) {
      event.preventDefault();
      handleItemSelect(items[activeIndex], event);
    }
  };

  return {
    menuRef,
    itemRefs,
    classes,
    styles: theme.styles,
    header,
    activeIndex,
    setActiveIndex,
    handleItemSelect,
    handleMenuKeyDown,
  };
}
