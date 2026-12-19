import { actionModule } from "./action/module";
import { ambientModule } from "./ambient/module";
import { backgroundModule } from "./background/module";
import { contextMenuModule } from "./context-menu/module";
import { controlsModule } from "./controls/module";
import { dataModule } from "./data/module";
import { dockModule } from "./dock/module";
import { loadingModule } from "./loading/module";
import { mediaModule } from "./media/module";
import { modalModule } from "./modal/module";
import { navigationModule } from "./navigation/module";
import { notificationModule } from "./notification/module";
import { sceneModule } from "./scene/module";

export {
  actionModule,
  ambientModule,
  backgroundModule,
  contextMenuModule,
  controlsModule,
  dataModule,
  dockModule,
  loadingModule,
  mediaModule,
  modalModule,
  navigationModule,
  notificationModule,
  sceneModule,
};

export const defaultModules = Object.freeze([
  backgroundModule,
  ambientModule,
  navigationModule,
  dockModule,
  controlsModule,
  contextMenuModule,
  loadingModule,
  mediaModule,
  modalModule,
  notificationModule,
] as const);
