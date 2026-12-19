import { DEFAULT_CACHE_MS, DEFAULT_STALE_MS } from "./constants";
import { stableKey } from "./keys";
import type { Query, QueryConfig, QueryParams } from "./types";

export function defineQuery<P extends QueryParams = void, T = unknown>(
  config: QueryConfig<P, T>,
): Query<P, T> {
  return Object.freeze({
    cacheMs: Math.max(0, config.cacheMs ?? DEFAULT_CACHE_MS),
    invalidateOn: Object.freeze([...(config.invalidateOn ?? [])]),
    keyOf: (params: P) => stableKey(config.name, params),
    load: config.load,
    name: config.name,
    refresh: Object.freeze({
      focus: config.refresh?.focus ?? true,
      intervalMs: config.refresh?.intervalMs ?? null,
      reconnect: config.refresh?.reconnect ?? true,
    }),
    retry: Math.max(0, Math.floor(config.retry ?? 0)),
    route: config.route ?? null,
    staleMs: Math.max(0, config.staleMs ?? DEFAULT_STALE_MS),
  });
}
