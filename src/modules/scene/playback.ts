import type { ScenePlayback } from "./types";

const STOPPERS = ["revert", "cancel", "kill", "stop"] as const;

function stop(target: unknown): void {
  if (!target || typeof target !== "object") return;
  for (const name of STOPPERS) {
    const method = (target as Record<string, unknown>)[name];
    if (typeof method === "function") {
      (method as () => void).call(target);
      return;
    }
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    (typeof value === "object" || typeof value === "function") &&
    value !== null &&
    typeof (value as { then?: unknown }).then === "function"
  );
}

function settle(playback: ScenePlayback): Promise<unknown> {
  if (!playback) return Promise.resolve();
  if (Array.isArray(playback)) {
    return Promise.all(playback.map((item: ScenePlayback) => settle(item)));
  }
  if (isThenable(playback)) {
    return new Promise((resolve) => {
      playback.then(resolve, resolve);
    });
  }
  const finished = (playback as { finished?: unknown }).finished;
  if (isThenable(finished)) {
    return new Promise((resolve) => {
      finished.then(resolve, resolve);
    });
  }
  return Promise.resolve();
}

export function stopAll(playback: ScenePlayback): void {
  if (!playback) return;
  if (Array.isArray(playback)) {
    for (const item of playback as ScenePlayback[]) stopAll(item);
    return;
  }
  stop(playback);
}

export function play(
  playback: ScenePlayback,
  signal: AbortSignal,
): Promise<unknown> {
  if (signal.aborted) {
    stopAll(playback);
    return Promise.resolve();
  }
  const onAbort = () => stopAll(playback);
  signal.addEventListener("abort", onAbort, { once: true });
  return settle(playback).finally(() => {
    signal.removeEventListener("abort", onAbort);
  });
}
