import type { ReactNode } from "react";

import type { PageModules } from "./modules";
import type {
  AnyFunction,
  RegistryLifecycle,
  RegistryMetadata,
} from "./registry";

export interface PageOptions {
  instanceId?: string;
  lifecycle?: RegistryLifecycle;
  priority?: number;
  scope?: string;
  source?: string;
  [key: string]: unknown;
}

export interface PageConfig {
  registry?: RegistryMetadata;
  title?: string;
}

export interface PageController {
  Provider: ({ children }: { children?: ReactNode }) => ReactNode;
  config: PageConfig;
  modules: PageModules;
  reset: () => void;
  set: (partial: Partial<PageConfig>) => void;
}

export interface RegistrationEntry {
  cleanupDelayMs: number | null;
  key: string;
  lifecycle: RegistryLifecycle | null;
  registerOptions: RegistryMetadata;
  scope: string | undefined;
  source: string;
  value: unknown;
}

export interface StableFunctionEntry {
  current: AnyFunction;
  stable: AnyFunction;
}

export interface PageControllerStore {
  getSnapshot: () => PageController | null;
  notify: () => void;
  register: (
    id: string,
    controllerRef: { current: PageController | null },
  ) => void;
  subscribe: (listener: () => void) => () => void;
  unregister: (id: string) => void;
}
