"use client";

import {
  type RefObject,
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
import { acquireGlobalScrollLock } from "@/foundation/utils";
import { useRequiredContext, useStore } from "@/react/hooks";
import { useIsClient } from "@/react/hooks/use-client-value";
import { useTheme } from "@/react/theme";

import {
  MODAL_BREAKPOINTS,
  MODAL_CHROME,
  MODAL_POSITIONS,
  modalTheme,
} from "./constants";
import { ModalContext } from "./context";
import {
  dispatchSmoothScrollLock,
  getFocusableElements,
  trapFocus,
} from "./dom";
import {
  getViewportIsMobile,
  isSidePosition,
  isVerticalEdgePosition,
  resolveActivePosition,
} from "./layout";
import { getModalIdentity } from "./state";
import type {
  ModalActions,
  ModalComponent,
  ModalEntry,
  ModalHookBinding,
  ModalHookControls,
  ModalInput,
  ModalOpenFn,
  ModalPageConfig,
  ModalState,
} from "./types";

export function useModalRegistration(
  config: ModalPageConfig | null | undefined,
  options?: RegistryMetadata & { enabled?: boolean },
): void {
  useModuleRegistration("modal", config, options);
}

export function useModalRegistryEntries(): {
  get: (type: string) => ModalComponent | undefined;
} {
  const entries = useRegistryEntries<"modal", ModalComponent>("modal");
  return useMemo(() => ({ get: (type: string) => entries[type] }), [entries]);
}

export function useModalActions(): ModalActions {
  return useRequiredContext(ModalContext, "useModalActions", "ModalProvider")
    .actions;
}

export function useModalState(): ModalState {
  const { store } = useRequiredContext(
    ModalContext,
    "useModalState",
    "ModalProvider",
  );
  return useStore(store);
}

export function useModal(): ModalState & ModalActions;
export function useModal(modalInput: ModalInput): ModalHookBinding;
export function useModal(
  modalInput?: ModalInput | null,
): (ModalState & ModalActions) | ModalHookBinding {
  const actions = useModalActions();
  const state = useModalState();

  return useMemo(() => {
    if (!modalInput) return { ...actions, ...state };

    const { component, type } = getModalIdentity(modalInput);
    const isOpen = state.modalStack.some(
      (entry) =>
        entry.modalType === type ||
        (component && entry.component === component),
    );
    const open: ModalOpenFn = (data, overrides) =>
      actions.openModal(modalInput, { ...overrides, data });
    const controls: ModalHookControls = {
      close: actions.closeModal,
      closeAll: actions.closeAllModals,
      isOpen,
      state,
    };

    return Object.assign([open, controls], controls, { open });
  }, [actions, modalInput, state]) as
    (ModalState & ModalActions) | ModalHookBinding;
}

export function useModalLayerModel({
  closeModal,
  entry,
  isMobileViewport,
  isTopModal,
  modalStack,
  registry,
  stackIndex,
}: {
  closeModal: (result?: unknown, targetModalId?: number | null) => void;
  entry: ModalEntry;
  isMobileViewport: boolean;
  isTopModal: boolean;
  modalStack: ModalEntry[];
  registry: { get: (key: string) => ModalComponent | undefined };
  stackIndex: number;
}) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const activePosition = resolveActivePosition(
    entry.position,
    entry.responsivePosition,
    isMobileViewport,
  );
  const ActiveModalComponent = entry.component || registry.get(entry.modalType);
  const isPanelChrome = entry.chrome !== MODAL_CHROME.BARE;
  const isLeftModal = activePosition === MODAL_POSITIONS.LEFT;
  const isSide = isSidePosition(activePosition);
  const isVerticalEdge = isVerticalEdgePosition(activePosition);
  const previousEntry = modalStack[stackIndex - 1] || null;
  useModalFocusTrap({ closeModal, entryId: entry.id, isTopModal, modalRef });

  return {
    modalRef,
    activePosition,
    ActiveModalComponent,
    isPanelChrome,
    isLeftModal,
    isSide,
    isVerticalEdge,
    previousEntry,
  };
}

export function useModalContainerModel() {
  return { theme: useTheme(modalTheme) };
}

export function useModalModel() {
  const { modalStack = [], isOpen, closeModal } = useModal();
  const registry = useModalRegistryEntries();
  const visibleModalStack = useMemo(
    () =>
      modalStack.filter((entry: ModalEntry) =>
        Boolean(entry.component || registry.get(entry.modalType)),
      ),
    [modalStack, registry],
  );
  const topModalEntry = visibleModalStack[visibleModalStack.length - 1] || null;
  const isModalVisible = Boolean(isOpen && topModalEntry);
  const mounted = useIsClient();
  const isMobileViewport = useMobileViewport();
  const [isTopExitSettling, setIsTopExitSettling] = useState(false);
  const previousTopModalIdRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    const currentTopModalId = topModalEntry?.id || null;
    const previousTopModalId = previousTopModalIdRef.current;
    const previousTopStillMounted = visibleModalStack.some(
      (entry: ModalEntry) => entry.id === previousTopModalId,
    );

    if (
      previousTopModalId &&
      previousTopModalId !== currentTopModalId &&
      !previousTopStillMounted
    ) {
      setIsTopExitSettling(true);
    }
    previousTopModalIdRef.current = currentTopModalId;
  }, [topModalEntry?.id, visibleModalStack]);
  useModalScrollLock(isModalVisible);

  return {
    modalStack,
    closeModal,
    registry,
    visibleModalStack,
    topModalEntry,
    isModalVisible,
    mounted,
    isMobileViewport,
    isTopExitSettling,
    setIsTopExitSettling,
    theme: useTheme(modalTheme),
  };
}

function useMobileViewport() {
  const [isMobileViewport, setIsMobileViewport] = useState(getViewportIsMobile);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;

    const mediaQuery = window.matchMedia(
      `(max-width: ${MODAL_BREAKPOINTS.MOBILE_MAX_WIDTH}px)`,
    );
    const handleViewportChange = (e: MediaQueryListEvent) =>
      setIsMobileViewport(e.matches);

    mediaQuery.addEventListener("change", handleViewportChange);
    return () => mediaQuery.removeEventListener("change", handleViewportChange);
  }, []);

  return isMobileViewport;
}

function useModalFocusTrap({
  closeModal,
  entryId,
  isTopModal,
  modalRef,
}: {
  closeModal: (result?: unknown, targetModalId?: number | null) => void;
  entryId: number;
  isTopModal: boolean;
  modalRef: RefObject<HTMLDivElement | null>;
}) {
  useEffect(() => {
    if (!isTopModal || !modalRef.current) return;
    const previouslyFocusedElement =
      document.activeElement as HTMLElement | null;
    const initialElements = getFocusableElements(modalRef.current);
    if (initialElements.length > 0) initialElements[0].focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal(null, entryId);
      else trapFocus(event, modalRef.current);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocusedElement?.isConnected)
        previouslyFocusedElement.focus();
    };
  }, [closeModal, entryId, isTopModal, modalRef]);
}

function useModalScrollLock(isModalVisible: boolean) {
  const releaseScrollLockRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (typeof document === "undefined") return;

    if (isModalVisible) {
      if (!releaseScrollLockRef.current)
        releaseScrollLockRef.current = acquireGlobalScrollLock();
    } else if (releaseScrollLockRef.current) {
      releaseScrollLockRef.current();
      releaseScrollLockRef.current = null;
    }
    dispatchSmoothScrollLock(isModalVisible);
  }, [isModalVisible]);
  useEffect(() => {
    return () => {
      releaseScrollLockRef.current?.();
      releaseScrollLockRef.current = null;
      dispatchSmoothScrollLock(false);
    };
  }, []);
}
