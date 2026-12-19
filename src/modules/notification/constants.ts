import { USER_MESSAGES } from "@/foundation/utils";
import { defineThemeSpec } from "@/react/theme";

import {
  type NotificationActions,
  type NotificationMotion,
  type NotificationState,
  type NotificationThemeSlot,
} from "./types";

export const TOAST_DURATIONS = Object.freeze({
  DEFAULT: 2000,
  SHORT: 1500,
} as const);

export const MESSAGE_ID_LENGTH = 64;

export const SESSION_EXPIRED_MESSAGE = USER_MESSAGES.unauthorized;

export const DOCK_STACK_ELEMENT_ID = "dock-card-stack";

export const notificationTheme = defineThemeSpec<
  NotificationThemeSlot,
  NotificationMotion
>("notification");

export const INITIAL_NOTIFICATION_STATE: NotificationState = Object.freeze({
  notifications: {},
});

export const INERT_NOTIFICATION_ACTIONS: NotificationActions = Object.freeze({
  dismissAllNotifications: () => {},
  dismissNotification: () => {},
  showNotification: () => null,
});
