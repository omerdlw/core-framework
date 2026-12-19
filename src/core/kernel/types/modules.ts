import type { ComponentType, Context, ReactNode } from "react";

import type { ExternalStore } from "@/foundation/utils";

import type { PageConfig } from "./page";
import type { RegistryDefinition } from "./registry";

export interface CoreModules {}

export type ModuleId = keyof CoreModules & string;

export interface ModuleRuntime<TState = unknown, TActions = unknown> {
  readonly actions: TActions;
  readonly store: ExternalStore<TState>;
}

export interface PageRegistration {
  key: string;
  value: unknown;
}

export interface ModulePageContext {
  pathname: string;
}

export interface PageModuleApi {
  set: (partial: Partial<PageConfig>) => void;
}

export type ModuleSliceItem<TSlice> = TSlice extends readonly (infer TItem)[]
  ? TItem
  : TSlice;

export interface ModulePageSpec<TSlice, TController> {
  select?(config: PageConfig): TSlice | null | undefined;
  entries?(
    item: ModuleSliceItem<TSlice>,
    context: ModulePageContext,
  ): readonly PageRegistration[] | null | undefined;
  use?(slice: TSlice | null, page: PageModuleApi): TController;
}

export interface CoreModule<
  TId extends string = string,
  TRuntime = unknown,
  TSlice = unknown,
  TController = unknown,
> {
  readonly id: TId;
  readonly context?: Context<TRuntime | null>;
  readonly Provider?: ComponentType<{ children?: ReactNode }>;
  readonly Backdrop?: ComponentType;
  readonly Overlay?: ComponentType;
  readonly uses?: readonly string[];
  readonly registry?: RegistryDefinition;
  readonly page?: ModulePageSpec<TSlice, TController>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- module type parameters are erased for any registered module
export type AnyCoreModule = CoreModule<string, any, any, any>;

export type ModuleRuntimeOf<M> =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- module type parameters are erased for inference
  M extends CoreModule<string, infer TRuntime, any, any> ? TRuntime : never;

export type ModuleStateOf<K extends ModuleId> =
  ModuleRuntimeOf<CoreModules[K]> extends ModuleRuntime<infer TState, unknown>
    ? TState
    : never;

export type ModuleControllerOf<M> =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- module type parameters are erased for inference
  M extends CoreModule<string, any, any, infer TController>
    ? TController
    : never;

export type PageModules = {
  [
    K in ModuleId as [ModuleControllerOf<CoreModules[K]>] extends [never]
      ? never
      : K
  ]?: ModuleControllerOf<CoreModules[K]>;
};
