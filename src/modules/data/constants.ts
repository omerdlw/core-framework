import type { QuerySnapshot } from "./types";

export const QUERY_STATUS = Object.freeze({
  ERROR: "error",
  IDLE: "idle",
  LOADING: "loading",
  READY: "ready",
} as const);

export const DEFAULT_STALE_MS = 30_000;
export const DEFAULT_CACHE_MS = 5 * 60_000;
export const RETRY_BASE_MS = 400;

export const IDLE_SNAPSHOT: QuerySnapshot<never> = Object.freeze({
  data: undefined,
  error: null,
  fetching: false,
  status: QUERY_STATUS.IDLE,
  updatedAt: 0,
});
