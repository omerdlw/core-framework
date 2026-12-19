import { defineModule } from "@/core/kernel";

export const sceneModule = defineModule({
  id: "scene",
  uses: ["navigation"],
});

declare module "@omerdlw/base-framework/kernel" {
  interface CoreModules {
    scene: typeof sceneModule;
  }
}
