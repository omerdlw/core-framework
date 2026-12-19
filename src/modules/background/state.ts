import type {
  BackgroundActions,
  BackgroundState,
  BackgroundStateComputed,
  ScopedOverride,
} from "./types";
import {
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  isDirectVideoUrl,
  isYouTubeUrl,
} from "./youtube/parse";

export const DEFAULT_BACKGROUND: BackgroundState = Object.freeze({
  animation: null,
  className: "",
  fadeEdges: null,
  fit: null,
  image: null,
  imageStyle: {},
  isPlaying: false,
  noiseStyle: {},
  overlay: false,
  overlayColor: "currentColor",
  overlayOpacity: 0,
  position: "center",
  video: null,
  videoClassName: "",
  videoElement: null,
  videoOptions: {
    autoplay: true,
    className: "",
    corp: 0,
    loop: false,
    muted: true,
    playbackRate: 1,
    width: null,
  },
  videoStyle: {},
  width: null,
});

export const DEFAULT_BACKGROUND_COMPUTED: BackgroundStateComputed =
  Object.freeze({
    ...DEFAULT_BACKGROUND,
    hasBackground: false,
    isVideo: false,
    isYouTube: false,
    posterUrl: null,
    youtubeVideoId: null,
  });

export const INERT_BACKGROUND_ACTIONS: BackgroundActions = Object.freeze({
  resetBackground: () => {},
  setBackground: () => {},
  setVideoElement: () => {},
  setVideoMuted: () => {},
  setVideoPlaying: () => {},
  toggleLoop: () => {},
  toggleMute: () => {},
  toggleVideo: () => {},
});

export function normalizeBackgroundInput(
  patch: Partial<BackgroundState> | string | null | undefined = {},
): Partial<BackgroundState> {
  if (!patch) return {};

  if (typeof patch === "string") {
    const trimmed = patch.trim();
    if (isYouTubeUrl(trimmed) || isDirectVideoUrl(trimmed)) {
      return { image: null, video: trimmed };
    }
    return { image: trimmed };
  }

  const nextPatch: Partial<BackgroundState> = { ...patch };

  if (
    typeof nextPatch.image === "string" &&
    isYouTubeUrl(nextPatch.image) &&
    !nextPatch.video
  ) {
    nextPatch.video = nextPatch.image;
    nextPatch.image = null;
  }

  return nextPatch;
}

function resolveIsPlaying(
  baseState: BackgroundState,
  patch: Partial<BackgroundState>,
  shouldAutoPlay: boolean,
) {
  if (patch.isPlaying !== undefined) return patch.isPlaying;
  if (patch.video !== undefined && Boolean(patch.video)) return shouldAutoPlay;
  return baseState.isPlaying;
}

function mergeAnimation(
  base: BackgroundState["animation"],
  patch: BackgroundState["animation"],
) {
  if (patch === undefined) return base;
  if (!patch) return patch;
  return { ...(base || {}), ...patch };
}

export function mergeBackgroundState(
  baseState: BackgroundState,
  patch: Partial<BackgroundState> | string = {},
): BackgroundState {
  const resolvedPatch = normalizeBackgroundInput(patch);

  const nextVideoOptions = {
    ...baseState.videoOptions,
    ...(resolvedPatch.videoOptions || {}),
  };

  const shouldAutoPlay = nextVideoOptions.autoplay !== false;
  const resolvedIsPlaying = resolveIsPlaying(
    baseState,
    resolvedPatch,
    shouldAutoPlay,
  );

  return {
    ...baseState,
    ...resolvedPatch,
    isPlaying: resolvedIsPlaying,
    animation: mergeAnimation(baseState.animation, resolvedPatch.animation),
    imageStyle: {
      ...baseState.imageStyle,
      ...(resolvedPatch.imageStyle || {}),
    },
    noiseStyle: {
      ...baseState.noiseStyle,
      ...(resolvedPatch.noiseStyle || {}),
    },
    videoOptions: nextVideoOptions,
    videoStyle: {
      ...baseState.videoStyle,
      ...(resolvedPatch.videoStyle || {}),
    },
  };
}

export function resolveBackgroundState(
  registryBackground: Partial<BackgroundState> | null,
  override: ScopedOverride,
  pathname: string | null,
): BackgroundState {
  const base = registryBackground
    ? mergeBackgroundState(DEFAULT_BACKGROUND, registryBackground)
    : DEFAULT_BACKGROUND;
  const patch = override.pathname === pathname ? override.patch : null;
  return patch ? mergeBackgroundState(base, patch) : base;
}

export function computeBackgroundState(
  background: BackgroundState,
): BackgroundStateComputed {
  const youtubeVideoId = extractYouTubeVideoId(background.video);
  const isYouTube = Boolean(youtubeVideoId);
  const isVideo = Boolean(background.video || isYouTube);

  return {
    ...background,
    hasBackground: Boolean(
      background.image ||
      isVideo ||
      background.color ||
      background.overlay ||
      (background.noiseStyle &&
        (background.noiseStyle.opacity === undefined ||
          (background.noiseStyle.opacity ?? 0) > 0)),
    ),
    isVideo,
    isYouTube,
    posterUrl: youtubeVideoId ? getYouTubeThumbnailUrl(youtubeVideoId) : null,
    youtubeVideoId,
  };
}

export interface BackgroundInputs {
  pathname: string | null;
  registryBackground: Partial<BackgroundState> | null;
}

function mergeOverridePatch(
  currentPatch: Partial<BackgroundState> | null,
  nextPatch: Partial<BackgroundState>,
): Partial<BackgroundState> {
  return {
    ...(currentPatch || {}),
    ...nextPatch,
    ...(currentPatch?.videoOptions || nextPatch.videoOptions
      ? {
          videoOptions: {
            ...(currentPatch?.videoOptions || {}),
            ...(nextPatch.videoOptions || {}),
          },
        }
      : {}),
  };
}

export function applyOverrideUpdate(
  prev: ScopedOverride,
  inputs: BackgroundInputs,
  updater: (current: BackgroundState) => Partial<BackgroundState>,
): ScopedOverride {
  const { pathname: currentPath, registryBackground: registry } = inputs;
  const currentPatch = prev.pathname === currentPath ? prev.patch : null;
  const rawNext = updater(resolveBackgroundState(registry, prev, currentPath));
  if (!rawNext || Object.keys(rawNext).length === 0) return prev;
  const normalizedNext = normalizeBackgroundInput(rawNext);
  return {
    patch: mergeOverridePatch(currentPatch, normalizedNext),
    pathname: currentPath,
  };
}
