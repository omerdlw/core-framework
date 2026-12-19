"use client";

import type { JSX, ReactNode } from "react";

import { GlobalError, GlobalErrorListener, ModuleError } from "@/core/error";
import {
  type AnyCoreModule,
  type AppRegistryEntry,
  Compose,
  ModuleHost,
  type ProviderEntry,
} from "@/core/kernel";
import { ModuleMotionConfig } from "@/react/theme";

interface CoreProviderSlots {
  afterContent?: ReactNode;
  beforeContent?: ReactNode;
  overlays?: ReactNode;
}

interface ModuleBoundaryProps {
  children?: ReactNode;
  name?: string;
}

function ModuleBoundary({ children, name }: ModuleBoundaryProps): JSX.Element {
  return (
    <ModuleError name={name}>
      <ModuleMotionConfig>{children}</ModuleMotionConfig>
    </ModuleError>
  );
}

export interface CoreProviderProps {
  children: ReactNode;
  modules: readonly AnyCoreModule[];
  overlays?: ReactNode;
  providers?: readonly ProviderEntry[];
  registryEntries?: readonly AppRegistryEntry[];
  slots?: CoreProviderSlots;
}

export function CoreProvider({
  children,
  modules,
  overlays,
  providers,
  registryEntries,
  slots,
}: CoreProviderProps): JSX.Element {
  const providerPipeline: readonly ProviderEntry[] = [
    GlobalError,
    [ModuleHost, { boundary: ModuleBoundary, modules, registryEntries }],
    ...(providers ?? []),
  ];

  return (
    <Compose providers={providerPipeline}>
      {slots?.beforeContent}
      {children}
      {slots?.afterContent}
      {overlays}
      {slots?.overlays}
      <GlobalErrorListener />
    </Compose>
  );
}
