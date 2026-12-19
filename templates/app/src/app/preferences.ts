import { definePreferences } from "@omerdlw/base-framework/persist";

export interface AppPreferences {
  animations: boolean;
}

export const appPreferences = definePreferences<AppPreferences>({
  defaults: { animations: true },
  key: "app-preferences",
  storage: "cookie",
});
