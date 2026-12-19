"use client";

import { type ReactNode, useEffect, useState } from "react";

import { getOrCreateGlobalContext } from "@/core/kernel";
import { createStore } from "@/foundation/utils";

import { createDataClient } from "./client";
import type { DataClient, DataRuntime } from "./types";

export const DataContext = getOrCreateGlobalContext<DataRuntime | null>(
  "DataContext",
  null,
);

const NO_STATE = createStore<null>(null);
const SHARED_KEY = Symbol.for("@omerdlw/base-framework/data/client");
type GlobalWithClient = typeof globalThis & { [SHARED_KEY]?: DataClient };

export function getSharedDataClient(): DataClient {
  const scope = globalThis as GlobalWithClient;
  return (scope[SHARED_KEY] ??= createDataClient());
}

export function DataProvider({ children }: { children?: ReactNode }) {
  const [runtime] = useState<DataRuntime>(() => ({
    actions: createDataClient(),
    store: NO_STATE,
  }));
  useEffect(() => () => runtime.actions.dispose(), [runtime]);
  return <DataContext value={runtime}>{children}</DataContext>;
}
