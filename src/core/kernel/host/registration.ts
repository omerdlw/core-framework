"use client";

import { useEffect } from "react";

import { report } from "@/foundation/utils";

import { REGISTRY_SOURCES } from "../constants";
import { useRegistry } from "../registry/hooks";
import { pickRegistryMetadata } from "../registry/schema";
import type { ModuleId, PageConfig, RegistryMetadata } from "../types/registry";
import { useInstalledModules } from "./installed";

const warnedMissing = new Set<string>();

function warnMissingModule(id: string): void {
  if (process.env.NODE_ENV === "production" || warnedMissing.has(id)) return;
  warnedMissing.add(id);
  report(
    "Module registration",
    `"${id}" is not installed, so its registration does nothing. Add the ${id} module to CoreProvider's modules.`,
    "warn",
  );
}

export function useModuleRegistration(
  id: ModuleId,
  value: unknown,
  options?: RegistryMetadata & { enabled?: boolean },
): void {
  const coreModule = useInstalledModules().find(
    (candidate) => candidate.id === id,
  );
  const wanted = options?.enabled !== false && value != null;
  const config = coreModule && wanted ? ({ [id]: value } as PageConfig) : null;
  const missing = wanted && !coreModule;
  useRegistry(config, pickRegistryMetadata(options));
  useEffect(() => {
    if (missing) warnMissingModule(String(id));
  }, [id, missing]);
}

export function useUserConfig(
  config: PageConfig | null | undefined,
  options?: Omit<RegistryMetadata, "source">,
): void {
  useRegistry(
    config ?? null,
    pickRegistryMetadata({ ...options, source: REGISTRY_SOURCES.USER }),
  );
}
