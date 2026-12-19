import type { StatusState } from "../types";
import type { StatusUpdate } from "./model";
import {
  isEquivalentOverlayStatus,
  isErrorStatus,
  resolveStatusPriority,
} from "./model";

const ACCOUNT_DELETE_STATUS_TYPE = "ACCOUNT_DELETE";

export function resolveUpdatedStatus(
  currentStatus: StatusState,
  nextStatusOrFn: StatusUpdate,
): StatusState {
  const nextStatus =
    typeof nextStatusOrFn === "function"
      ? nextStatusOrFn(currentStatus)
      : nextStatusOrFn;
  if (!nextStatus) return null;
  if (isEquivalentOverlayStatus(currentStatus, nextStatus))
    return currentStatus;
  if (!currentStatus) return nextStatus;
  return resolveStatusPriority(nextStatus) >=
    resolveStatusPriority(currentStatus)
    ? nextStatus
    : currentStatus;
}

export function resolveExpiredStatus(
  currentStatus: StatusState,
  clearTypes: string[],
): StatusState {
  if (!currentStatus) return currentStatus;
  if (clearTypes.length === 0 || clearTypes.includes(currentStatus.type))
    return null;
  return currentStatus;
}

export function isClearedByRouteChange(currentStatus: StatusState): boolean {
  return Boolean(
    currentStatus &&
    isErrorStatus(currentStatus.type) &&
    currentStatus.type !== ACCOUNT_DELETE_STATUS_TYPE,
  );
}
