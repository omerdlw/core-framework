import type { CookieOptions, StorageAdapter } from "./types";

const DAY_SECONDS = 86_400;

function webStorage(read: () => Storage | undefined): StorageAdapter {
  const area = () => {
    try {
      return read() ?? null;
    } catch {
      return null;
    }
  };
  return Object.freeze({
    get: (key: string) => {
      try {
        return area()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    remove: (key: string) => {
      try {
        area()?.removeItem(key);
      } catch {
        return;
      }
    },
    set: (key: string, value: string) => {
      try {
        area()?.setItem(key, value);
      } catch {
        return;
      }
    },
    watch: (key: string, listener: () => void) => {
      if (typeof window === "undefined") return () => {};
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) listener();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  });
}

export function localStorageAdapter(): StorageAdapter {
  return webStorage(() =>
    typeof window === "undefined" ? undefined : window.localStorage,
  );
}

export function sessionStorageAdapter(): StorageAdapter {
  return webStorage(() =>
    typeof window === "undefined" ? undefined : window.sessionStorage,
  );
}

export function memoryStorage(
  seed: Readonly<Record<string, string>> = {},
): StorageAdapter {
  const values = new Map(Object.entries(seed));
  const listeners = new Map<string, Set<() => void>>();
  const notify = (key: string) =>
    listeners.get(key)?.forEach((listener) => listener());
  return Object.freeze({
    get: (key: string) => values.get(key) ?? null,
    remove: (key: string) => {
      values.delete(key);
      notify(key);
    },
    set: (key: string, value: string) => {
      values.set(key, value);
      notify(key);
    },
    watch: (key: string, listener: () => void) => {
      const set = listeners.get(key) ?? new Set();
      set.add(listener);
      listeners.set(key, set);
      return () => set.delete(listener);
    },
  });
}

export function readCookie(
  source: string | Request | Headers | null | undefined,
  name: string,
): string | null {
  const header =
    typeof source === "string"
      ? source
      : source instanceof Headers
        ? source.get("cookie")
        : (source?.headers.get("cookie") ?? null);
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const value = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

export function serializeCookie(
  name: string,
  value: string,
  {
    domain,
    maxAgeDays = 365,
    path = "/",
    sameSite = "lax",
    secure,
  }: CookieOptions = {},
): string {
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    `Max-Age=${Math.round(maxAgeDays * DAY_SECONDS)}`,
    `SameSite=${sameSite[0].toUpperCase()}${sameSite.slice(1)}`,
    domain ? `Domain=${domain}` : null,
    (secure ?? sameSite === "none") ? "Secure" : null,
  ]
    .filter(Boolean)
    .join("; ");
}

export function cookieStorage(options: CookieOptions = {}): StorageAdapter {
  const hasDocument = () => typeof document !== "undefined";
  return Object.freeze({
    get: (key: string) =>
      (hasDocument() ? readCookie(document.cookie, key) : null) || null,
    remove: (key: string) => {
      if (hasDocument()) {
        document.cookie = serializeCookie(key, "", {
          ...options,
          maxAgeDays: 0,
        });
      }
    },
    set: (key: string, value: string) => {
      if (hasDocument()) document.cookie = serializeCookie(key, value, options);
    },
  });
}
