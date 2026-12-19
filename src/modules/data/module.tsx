"use client";

import { defineModule } from "@/core/kernel";

import { DataContext, DataProvider } from "./context";
import { DataPrefetch } from "./overlay";

export const dataModule = defineModule({
  id: "data",
  context: DataContext,
  Provider: DataProvider,
  Overlay: DataPrefetch,
  uses: ["navigation"],
});

declare module "@omerdlw/base-framework/kernel" {
  interface CoreModules {
    data: typeof dataModule;
  }
}
