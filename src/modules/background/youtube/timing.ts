import { report } from "@/foundation/utils";

const IFRAME_MIN_END_MARGIN = 0.4;

export function scheduleRetryTimer(
  timerIds: Set<number>,
  callback: () => void,
  delay: number,
) {
  const timerId = window.setTimeout(() => {
    timerIds.delete(timerId);
    try {
      callback();
    } catch (error) {
      report("Background playback retry", error, "warn");
    }
  }, delay);
  timerIds.add(timerId);
}

function resolveEffectiveEnd(endTime: number, corp: number, duration: number) {
  if (endTime > 0) return endTime;
  if (corp > 0 && duration > 0) return duration - corp;
  return 0;
}

export function resolveIframeSafetyEnd(
  endTime: number,
  corp: number,
  duration: number,
) {
  if (endTime > 0) return endTime;
  if (duration > 0) return duration - Math.max(corp, IFRAME_MIN_END_MARGIN);
  return 0;
}

export function hasPassedEnd(
  currentTime: number,
  endTime: number,
  corp: number,
  duration: number,
) {
  const effectiveEnd = resolveEffectiveEnd(endTime, corp, duration);
  return effectiveEnd > 0 && currentTime >= effectiveEnd;
}

export function isWithinCorp(
  currentTime: number,
  duration: number | undefined,
  corp: number,
) {
  if (!duration) return false;
  return corp > 0 && currentTime >= duration - corp;
}
