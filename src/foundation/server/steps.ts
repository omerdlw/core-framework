import { SERVER_CODE } from "./codes";
import { ServerFailure } from "./failure";
import type { RateLimitHit, RateLimitStore, ServerCall, Step } from "./types";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const ADDRESS_HEADERS = ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"];

interface StepInput<C> {
  readonly call: ServerCall;
  readonly context: C;
}

type Resolver<C, T> = (input: StepInput<C>) => T | Promise<T>;

export function defineStep<
  C extends object = object,
  A extends object = object,
>(step: Step<C, A>): Step<C, A> {
  return step;
}

export function provide<C extends object, A extends object>(
  resolve: Resolver<C, A>,
): Step<C, A> {
  return async ({ call, context, next }) =>
    next(await resolve({ call, context }));
}

export function requireAuth<C extends object, U>(
  resolve: Resolver<C, U | null | undefined>,
): Step<C, { user: U }> {
  return async ({ call, context, next }) => {
    const user = await resolve({ call, context });
    if (user === null || user === undefined) {
      throw new ServerFailure(SERVER_CODE.UNAUTHORIZED);
    }
    return next({ user });
  };
}

export function optionalAuth<C extends object, U>(
  resolve: Resolver<C, U | null | undefined>,
): Step<C, { user: U | null }> {
  return async ({ call, context, next }) =>
    next({ user: (await resolve({ call, context })) ?? null });
}

export function allow<C extends object>(
  check: Resolver<C, boolean>,
  message?: string,
): Step<C, object> {
  return async ({ call, context, next }) => {
    if (!(await check({ call, context }))) {
      throw new ServerFailure(SERVER_CODE.FORBIDDEN, message);
    }
    return next();
  };
}

export function clientAddress(request: Request | null): string | null {
  if (!request) return null;
  for (const header of ADDRESS_HEADERS) {
    const value = request.headers.get(header);
    if (value) return value.split(",")[0].trim();
  }
  return null;
}

export function memoryRateStore({
  now = Date.now,
}: { now?: () => number } = {}): RateLimitStore {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return {
    hit(key, limit, windowMs) {
      const time = now();
      if (windows.size > 10_000) {
        for (const [stored, window] of windows) {
          if (window.resetAt <= time) windows.delete(stored);
        }
      }
      const current = windows.get(key);
      const window =
        current && current.resetAt > time
          ? current
          : { count: 0, resetAt: time + windowMs };
      window.count += 1;
      windows.set(key, window);
      return {
        allowed: window.count <= limit,
        remaining: Math.max(0, limit - window.count),
        resetAt: window.resetAt,
      };
    },
  };
}

export interface RateLimitOptions<C> {
  readonly key?: Resolver<C, string | null | undefined>;
  readonly limit: number;
  readonly now?: () => number;
  readonly scope?: string;
  readonly store: RateLimitStore;
  readonly windowMs?: number;
}

function announce(
  call: ServerCall,
  limit: number,
  hit: RateLimitHit,
  now: number,
) {
  const headers = call.response.headers;
  headers.set("RateLimit-Limit", String(limit));
  headers.set("RateLimit-Remaining", String(hit.remaining));
  headers.set(
    "RateLimit-Reset",
    String(Math.max(0, Math.ceil((hit.resetAt - now) / 1000))),
  );
}

export function rateLimit<C extends object>({
  key = ({ call }) => clientAddress(call.request),
  limit,
  now = Date.now,
  scope = "default",
  store,
  windowMs = 60_000,
}: RateLimitOptions<C>): Step<C, object> {
  return async ({ call, context, next }) => {
    const id = await key({ call, context });
    if (!id) return next();
    const hit = await store.hit(`${scope}:${id}`, limit, windowMs);
    const time = now();
    announce(call, limit, hit, time);
    if (!hit.allowed) {
      call.response.headers.set(
        "Retry-After",
        String(Math.max(1, Math.ceil((hit.resetAt - time) / 1000))),
      );
      throw new ServerFailure(SERVER_CODE.RATE_LIMITED);
    }
    return next();
  };
}

export function sameOrigin<C extends object>({
  allowed = [],
}: { allowed?: readonly string[] } = {}): Step<C, object> {
  return ({ call, next }) => {
    const request = call.request;
    if (!request || SAFE_METHODS.has(request.method)) return next();
    const origin = request.headers.get("origin");
    const own = new URL(request.url).origin;
    if (origin && (origin === own || allowed.includes(origin))) return next();
    throw new ServerFailure(SERVER_CODE.FORBIDDEN);
  };
}

function sameSecret(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

export function requireSecret<C extends object>({
  header = "authorization",
  scheme = "Bearer",
  secret,
}: {
  header?: string;
  scheme?: string | null;
  secret: () => string | null | undefined;
}): Step<C, object> {
  return ({ call, next }) => {
    const expected = secret();
    const sent = call.request?.headers.get(header) ?? "";
    const wanted = expected
      ? scheme
        ? `${scheme} ${expected}`
        : expected
      : null;
    if (!wanted || !sameSecret(sent, wanted)) {
      throw new ServerFailure(SERVER_CODE.UNAUTHORIZED);
    }
    return next();
  };
}

export interface CacheOptions {
  readonly maxAge: number;
  readonly scope?: "public" | "private";
  readonly staleWhileRevalidate?: number;
}

export function cacheControl<C extends object>(
  options: CacheOptions | string,
): Step<C, object> {
  const value =
    typeof options === "string"
      ? options
      : [
          options.scope ?? "public",
          `max-age=${options.maxAge}`,
          options.staleWhileRevalidate === undefined
            ? null
            : `stale-while-revalidate=${options.staleWhileRevalidate}`,
        ]
          .filter(Boolean)
          .join(", ");
  return async ({ call, next }) => {
    const outcome = await next();
    const succeeded =
      outcome instanceof Response ? outcome.ok : outcome.success;
    if (
      call.kind === "route" &&
      succeeded &&
      !call.response.headers.has("cache-control")
    ) {
      call.response.headers.set("cache-control", value);
    }
    return outcome;
  };
}
