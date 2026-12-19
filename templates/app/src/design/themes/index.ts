import { contextMenuThemeConfig } from "./context-menu";
import { dockThemeConfig } from "./dock";
import { modalThemeConfig } from "./modal";
import { notificationThemeConfig } from "./notification";
import { errorThemeConfig, loadingThemeConfig } from "./screens";

export const THEMES = Object.freeze([
  contextMenuThemeConfig,
  dockThemeConfig,
  errorThemeConfig,
  loadingThemeConfig,
  modalThemeConfig,
  notificationThemeConfig,
]);
