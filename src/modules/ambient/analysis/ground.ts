import type { AmbientGround, AmbientRole, OklchColor } from "../types";
import {
  type Cluster,
  pickBest,
  salience,
  skinLikeness,
  warmth,
} from "./measures";
import {
  clamp,
  contrastRatio,
  GAMUT_HEADROOM,
  hueDistance,
  maxChroma,
  smoothstep,
} from "./oklab";
import { fitTone } from "./swatches";

export interface GroundSpec {
  roles: Record<AmbientRole, readonly [number, number]>;
  fallback: { accent: number; vibrant: number };
  roleContrast: number;
  region: readonly [number, number];
  regionFallback: readonly [number, number];
  page: { drift: number; gain: number; l: number };
}

export const GROUNDS: Record<AmbientGround, GroundSpec> = {
  dark: {
    fallback: { accent: 0.72, vibrant: 0.78 },
    page: { drift: 0.02, gain: 0.06, l: 0.16 },
    region: [0.42, 0.72],
    regionFallback: [0.3, 0.7],
    roleContrast: 3,
    roles: {
      accent: [0.55, 0.8],
      dominant: [0.42, 0.74],
      muted: [0.38, 0.66],
      vibrant: [0.62, 0.84],
    },
  },
  light: {
    fallback: { accent: 0.52, vibrant: 0.56 },
    page: { drift: 0.008, gain: 0.03, l: 0.955 },
    region: [0.8, 0.9],
    regionFallback: [0.945, 0.965],
    roleContrast: 4.5,
    roles: {
      accent: [0.46, 0.62],
      dominant: [0.42, 0.6],
      muted: [0.42, 0.58],
      vibrant: [0.5, 0.64],
    },
  },
};

const PAGE_MEAN_LIGHTNESS_PIVOT = 0.45;

const SHADOW_MAX_SOURCE_LIGHTNESS = 0.5;
const SHADOW_MIN_SOURCE_CHROMA = 0.02;
const SHADOW_MIN_SOURCE_POPULATION = 0.02;
const SHADOW_POPULATION_EXPONENT = 0.5;
const DARK_PAGE_CHROMA_SHARE = 0.5;
const DARK_PAGE_CHROMA_CAP = 0.1;
const DARK_PAGE_GAMUT_SHARE = 0.85;
const MOOD_SHARE = 0.35;
const MOOD_HUE_RANGE = 30;

const LIGHT_PAGE_CHROMA_SHARE = 0.35;
const LIGHT_PAGE_CHROMA_MIN = 0.01;
const LIGHT_PAGE_CHROMA_CAP = 0.05;
const LIGHT_PAGE_FLOOR = 0.9;
const LIGHT_PAGE_STEP = 0.005;

export interface PageContext {
  clusters: Cluster[];
  dilution: number;
  ground: GroundSpec;
  meanL: number;
  neutral: boolean;
}

const READABLE_STEP = 0.01;

export function readableOn(
  tone: OklchColor,
  page: OklchColor,
  min: number,
  toward: "dark" | "light",
): OklchColor {
  let current = tone;
  while (
    contrastRatio(current, page) < min &&
    current.l > READABLE_STEP &&
    current.l < 1 - READABLE_STEP
  ) {
    current = fitTone(
      current.h,
      current.l + (toward === "dark" ? -READABLE_STEP : READABLE_STEP),
      current.c,
    );
  }
  return current;
}

function pageLightness({ meanL, ground }: PageContext): number {
  const { drift, gain, l } = ground.page;
  return clamp(
    l + (meanL - PAGE_MEAN_LIGHTNESS_PIVOT) * gain,
    l - drift,
    l + drift,
  );
}

export function buildDarkPage(
  dominant: Cluster | null,
  context: PageContext,
  dominantShare = 0,
): OklchColor {
  const { clusters, neutral } = context;
  const mood = dominant && dominantShare >= MOOD_SHARE ? dominant : null;
  const shadowPick = neutral
    ? null
    : pickBest(
        clusters.filter(
          (cluster) =>
            cluster.l <= SHADOW_MAX_SOURCE_LIGHTNESS &&
            cluster.c >= SHADOW_MIN_SOURCE_CHROMA &&
            cluster.pop >= SHADOW_MIN_SOURCE_POPULATION &&
            (!mood || hueDistance(cluster.h, mood.h) <= MOOD_HUE_RANGE),
        ),
        (cluster) =>
          Math.pow(cluster.pop, SHADOW_POPULATION_EXPONENT) *
          cluster.c *
          salience(cluster) *
          smoothstep(0.05, 0.14, cluster.l),
      );
  const deepSource = shadowPick ?? dominant;
  const lightness = pageLightness(context);
  if (!deepSource) return { c: 0, h: 0, l: lightness };
  const room = maxChroma(lightness, deepSource.h) * GAMUT_HEADROOM;
  return {
    c: Math.min(
      deepSource.c * DARK_PAGE_CHROMA_SHARE * context.dilution,
      room * DARK_PAGE_GAMUT_SHARE,
      DARK_PAGE_CHROMA_CAP,
    ),
    h: deepSource.h,
    l: lightness,
  };
}

export function buildLightPage(
  dominant: Cluster | null,
  context: PageContext,
): OklchColor {
  const lightness = pageLightness(context);
  if (context.neutral || !dominant) return { c: 0, h: 0, l: lightness };
  const chroma =
    clamp(
      dominant.c * LIGHT_PAGE_CHROMA_SHARE,
      LIGHT_PAGE_CHROMA_MIN,
      LIGHT_PAGE_CHROMA_CAP,
    ) *
    (1 - 0.3 * warmth(dominant.h)) *
    (1 - 0.3 * skinLikeness(dominant)) *
    context.dilution;
  let l = lightness;
  while (
    l - LIGHT_PAGE_STEP >= LIGHT_PAGE_FLOOR &&
    maxChroma(l, dominant.h) * GAMUT_HEADROOM < chroma
  ) {
    l -= LIGHT_PAGE_STEP;
  }
  return fitTone(dominant.h, l, chroma);
}
