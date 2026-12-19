"use client";

import { defineModule } from "@/core/kernel";

import { ActionContext, ActionProvider } from "./context";
import { ActionOverlay } from "./overlay";

export const actionModule = defineModule({
  id: "action",
  context: ActionContext,
  Provider: ActionProvider,
  Overlay: ActionOverlay,
});

declare module "@omerdlw/base-framework/kernel" {
  interface CoreModules {
    action: typeof actionModule;
  }
}
