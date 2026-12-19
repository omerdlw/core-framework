"use client";

import { actionModule } from "@omerdlw/base-framework/action";
import { contextMenuModule } from "@omerdlw/base-framework/context-menu";
import { dataModule } from "@omerdlw/base-framework/data";
import { dockModule } from "@omerdlw/base-framework/dock";
import { type AppRegistryEntry, Compose } from "@omerdlw/base-framework/kernel";
import { loadingModule } from "@omerdlw/base-framework/loading";
import { modalModule } from "@omerdlw/base-framework/modal";
import { navigationModule } from "@omerdlw/base-framework/navigation";
import { notificationModule } from "@omerdlw/base-framework/notification";
import { PreferencesProvider } from "@omerdlw/base-framework/preferences";
import { CoreProvider } from "@omerdlw/base-framework/provider";
import { sceneModule } from "@omerdlw/base-framework/scene";
import type { ReactNode } from "react";

import { DesignProvider } from "@/design/provider";

import { type AppPreferences, appPreferences } from "./preferences";

const MODULES = Object.freeze([
  actionModule,
  dataModule,
  navigationModule,
  dockModule,
  contextMenuModule,
  loadingModule,
  modalModule,
  notificationModule,
  sceneModule,
]);

const REGISTRY: readonly AppRegistryEntry[] = Object.freeze([
  {
    type: "dock",
    items: {
      "/": {
        description: "Built on Base Framework",
        icon: "lucide:house",
        name: "home",
        path: "/",
        title: "Home",
      },
    },
  },
]);

export function Providers({
  children,
  preferences,
}: {
  children: ReactNode;
  preferences: AppPreferences;
}) {
  return (
    <PreferencesProvider initial={preferences} preferences={appPreferences}>
      <Compose
        providers={[
          DesignProvider,
          [CoreProvider, { modules: MODULES, registryEntries: REGISTRY }],
        ]}
      >
        {children}
      </Compose>
    </PreferencesProvider>
  );
}
