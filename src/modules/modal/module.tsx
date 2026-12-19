"use client";

import {
  lazy,
  Suspense,
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  defineModule,
  type PageConfig,
  type PageModuleApi,
} from "@/core/kernel";
import { createStore } from "@/foundation/utils";
import { useStore } from "@/react/hooks";

import { ModalContext, ModalProvider } from "./context";
import { useModal, useModalActions } from "./hooks";
import type * as OverlayView from "./overlay";
import { getModalIdentity, INITIAL_MODAL_STATE } from "./state";
import type {
  DefineModalOptions,
  ModalDefinition,
  ModalInput,
  ModalPageApi,
  ModalPageConfig,
  ModalState,
} from "./types";

let overlayChunk: Promise<typeof OverlayView> | null = null;
const loadOverlay = () => (overlayChunk ??= import("./overlay"));

const LazyModal = lazy(() =>
  loadOverlay().then((view) => ({ default: view.Modal })),
);

const IDLE_STORE = createStore<ModalState>(INITIAL_MODAL_STATE, {
  freezeSnapshots: false,
});

const IDLE_PRELOAD_FALLBACK_MS = 2000;

function preloadWhenIdle(): () => void {
  const preload = () => void loadOverlay();
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(preload);
    return () => window.cancelIdleCallback(handle);
  }
  const timer = setTimeout(preload, IDLE_PRELOAD_FALLBACK_MS);
  return () => clearTimeout(timer);
}

const hasOpenModal = (state: ModalState) => state.isOpen;

function ModalOverlay() {
  const modal = use(ModalContext);
  const isOpen = useStore(modal?.store ?? IDLE_STORE, hasOpenModal);
  const [needed, setNeeded] = useState(false);
  if (isOpen && !needed) setNeeded(true);

  useEffect(() => (modal ? preloadWhenIdle() : undefined), [modal]);

  if (!needed) return null;
  return (
    <Suspense fallback={null}>
      <LazyModal />
    </Suspense>
  );
}

function selectPageModals(config: PageConfig): ModalPageConfig | null {
  return config.modal ?? null;
}

function useModalPage(
  slice: ModalPageConfig | null,
  page: PageModuleApi,
): ModalPageApi {
  const actions = useModalActions();
  const sliceRef = useRef(slice);
  useLayoutEffect(() => {
    sliceRef.current = slice;
  }, [slice]);

  return useMemo(
    () => ({
      ...actions,
      open: (modal: ModalInput, data: Record<string, unknown> = {}) => {
        const own =
          typeof modal === "string" && modal !== "registry"
            ? sliceRef.current?.[modal]
            : undefined;
        return actions.openModal((own as ModalInput) ?? modal, { data });
      },
      set: (modal: ModalPageConfig) => page.set({ modal }),
    }),
    [actions, page],
  );
}

export const modalModule = defineModule({
  id: "modal",
  context: ModalContext,
  Provider: ModalProvider,
  Overlay: ModalOverlay,
  registry: {
    cleanupDelayMs: 600,
    keyPolicy: "named",
    lifecycle: "immediate",
    valueKind: "component",
  },
  page: {
    select: selectPageModals,
    entries: (slice: ModalPageConfig) =>
      Object.entries(slice).map(([key, value]) => ({ key, value })),
    use: useModalPage,
  },
});

declare module "@omerdlw/base-framework/kernel" {
  interface CoreModules {
    modal: typeof modalModule;
  }
  interface PageConfig {
    modal?: ModalPageConfig;
  }
}

export function defineModal(
  definition: DefineModalOptions = {},
): ModalDefinition {
  const { type } = getModalIdentity(definition);

  const modalDefinition: ModalDefinition = Object.freeze({
    ...definition,
    id: definition.id || type,
    isModalDefinition: true,
    type,
    use: function useDefinedModal() {
      return useModal(modalDefinition);
    },
  });
  return modalDefinition;
}
