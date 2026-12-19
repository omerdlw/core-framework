import { clamp } from "@/foundation/utils";

import { PLAYBACK_RATES } from "../constants";

export const MEDIA_SKIP_SECONDS = 10;
const VOLUME_KEY_STEP = 0.05;
export const RESTORED_VOLUME = 0.7;
export const SCRUBBER_KEY_STEP_SECONDS = 5;
const LOW_VOLUME_THRESHOLD = 0.5;
const PERCENT = 100;

export function toPercentString(fraction: number): string {
  return `${fraction * PERCENT}%`;
}

export function roundVolume(fraction: number): number {
  return Math.round(fraction * PERCENT) / PERCENT;
}

export function getNextPlaybackRate(current: number): number {
  const currentIndex = (PLAYBACK_RATES as readonly number[]).indexOf(current);
  return PLAYBACK_RATES[(currentIndex + 1) % PLAYBACK_RATES.length];
}

export function normalizePlaybackRate(rate: unknown): number {
  const nextRate = Number(rate);
  return Number.isFinite(nextRate) && nextRate > 0 ? nextRate : 1;
}

export function getSkipForwardTime(current: number, duration: number): number {
  return duration > 0
    ? Math.min(duration, current + MEDIA_SKIP_SECONDS)
    : current + MEDIA_SKIP_SECONDS;
}

export function getVolumeIcon(effectiveVolume: number): string {
  if (effectiveVolume === 0) return "volumeMuted";
  if (effectiveVolume < LOW_VOLUME_THRESHOLD) return "volumeSmall";
  return "volumeLoud";
}

export function getProgressRatio(current: number, total: number): number {
  return total > 0 ? clamp(current / total, 0, 1) : 0;
}

export function getTrackPosition(
  clientX: number,
  rect: { left: number; width: number },
): { offsetX: number; fraction: number } {
  const offsetX = clamp(clientX - rect.left, 0, rect.width);
  return { offsetX, fraction: rect.width > 0 ? offsetX / rect.width : 0 };
}

export function paintVolume(
  fillElement: HTMLElement | null,
  thumbElement: HTMLElement | null,
  percent: string,
): void {
  if (fillElement) fillElement.style.width = percent;
  if (thumbElement) thumbElement.style.left = percent;
}

export function stepVolume(volume: number, direction: 1 | -1): number {
  return direction === 1
    ? Math.min(1, volume + VOLUME_KEY_STEP)
    : Math.max(0, volume - VOLUME_KEY_STEP);
}
