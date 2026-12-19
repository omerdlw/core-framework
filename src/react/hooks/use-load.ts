"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { isFailure } from "@/foundation/result";
import { report } from "@/foundation/utils";

/**
 * What `useLoad` returns: loading, the loaded data or the error message.
 */
export type Loaded<T> =
  | { error: string; status: "error" }
  | { status: "loading" }
  | { data: T; status: "ready" };

/**
 * Options for `useLoad`.
 */
export interface LoadOptions {
  fallback: string;
  name: string;
  stale?: boolean;
}

type Settled<T> = Exclude<T, { success: false }>;

const LOADING = Object.freeze({ status: "loading" as const });

const messageOf = (error: unknown, fallback: string): string =>
  typeof error === "string" && error.length > 0 ? error : fallback;

/**
 * Loads data when `key` changes and keeps the answer for that key. A
 * `{ success: false }` answer becomes an error; a thrown error is reported
 * under `name` and shown as `fallback`. A null key loads nothing. With
 * `stale`, the last answer stays while the next key loads.
 */
export function useLoad<T>(
  key: string | null,
  load: () => Promise<T>,
  { fallback, name, stale = false }: LoadOptions,
): Loaded<Settled<T>> {
  const [settled, setSettled] = useState<{
    key: string;
    value: Loaded<Settled<T>>;
  } | null>(null);
  const read = useEffectEvent(load);
  const fail = useEffectEvent((error: unknown) => {
    report(name, error);
    return fallback;
  });
  const failure = useEffectEvent((error: unknown) =>
    messageOf(error, fallback),
  );

  useEffect(() => {
    if (key === null) return;
    let live = true;
    read().then(
      (value) => {
        if (!live) return;
        setSettled({
          key,
          value: isFailure(value)
            ? { error: failure(value.error), status: "error" }
            : { data: value as Settled<T>, status: "ready" },
        });
      },
      (error: unknown) => {
        const message = fail(error);
        if (live) {
          setSettled({ key, value: { error: message, status: "error" } });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [key]);

  if (!settled || key === null) return LOADING;
  return settled.key === key || stale ? settled.value : LOADING;
}
