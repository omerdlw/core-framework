"use client";

import { useEffect } from "react";

import { report } from "@/foundation/utils";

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

/**
 * Registers a value for an installed module for as long as the component is
 * mounted. Outside production it warns once when the module is not installed.
 */
export function useModuleRegistration(
  id: ModuleId,
  value: unknown,
  options?: RegistryMetadata & { enabled?: boolean },
): void {
  const coreModule = useInstalledModules().find(
    (candidate) => candidate.id === id,
  );
  const wanted = options?.enabled !== false && value != null;
  const config =
    coreModule && wanted ? ({ [id]: value } as PageConfig) : null;
  const missing = wanted && !coreModule;
  useRegistry(config, pickRegistryMetadata(options));
  useEffect(() => {
    if (missing) warnMissingModule(String(id));
  }, [id, missing]);
}
