"use client";

import { MotionConfig, useReducedMotion } from "motion/react";
import { type CSSProperties, type ReactNode, use, useMemo } from "react";

import { getOrInsert } from "@/foundation/utils/collections";
import {
  defineMotion,
  type MotionClock,
  type MotionTokens,
  NEUTRAL_TEMPO,
  retimeModuleMotion,
} from "@/foundation/utils/tempo";
import { getOrCreateGlobalContext } from "@/react/context";

import {
  ComponentsContext,
  IconsContext,
  mergeComponents,
  type ThemeComponents,
  type ThemeIcons,
} from "./parts";

export {
  type FrameworkIcon,
  type ThemeButtonProps,
  type ThemeComponents,
  ThemeButton,
  ThemeIcon,
  type ThemeIconProps,
  type ThemeIcons,
  ThemeSpinner,
  type ThemeSpinnerProps,
  ThemeTooltip,
  type ThemeTooltipProps,
  useIconName,
  useThemeComponents,
} from "./parts";

export interface ThemeSpec<S extends string = string, M = never> {
  readonly id: string;
  readonly _slots?: S;
  readonly _motion?: M;
}

interface ThemeVisuals<S extends string> {
  slots: Readonly<Record<S, string>>;
  styles?: Readonly<Partial<Record<S, CSSProperties>>>;
}

export type ThemeConfig<S extends string, M = never> = ThemeVisuals<S> &
  ([M] extends [never] ? { motion?: undefined } : { motion: M });

export interface ResolvedTheme<S extends string> {
  readonly slots: Readonly<Record<S, string>>;
  readonly styles: Readonly<Partial<Record<S, CSSProperties>>>;
}

export interface ThemeEntry {
  readonly id: string;
  readonly config: ThemeVisuals<string> & { motion?: unknown };
}

export function defineThemeSpec<S extends string, M = never>(
  id: string,
): ThemeSpec<S, M> {
  return Object.freeze({ id });
}

export function defineTheme<S extends string, M = never>(
  spec: ThemeSpec<S, M>,
  config: ThemeConfig<NoInfer<S>, NoInfer<M>>,
): ThemeEntry {
  return { id: spec.id, config };
}

const EMPTY: ReadonlyMap<string, ThemeEntry["config"]> = new Map();
const ThemeContext = getOrCreateGlobalContext<
  ReadonlyMap<string, ThemeEntry["config"]>
>("ThemeContext", EMPTY);

interface MotionState extends MotionClock {
  readonly tokens: MotionTokens;
}

const DEFAULT_MOTION = defineMotion({});
const NO_MOTION_PROVIDER: MotionState = Object.freeze({
  reduced: false,
  tempo: NEUTRAL_TEMPO,
  tokens: DEFAULT_MOTION,
});
const MotionContext = getOrCreateGlobalContext<MotionState>(
  "MotionContext",
  NO_MOTION_PROVIDER,
);

interface MotionProviderProps {
  children?: ReactNode;
  tokens: MotionTokens;
}

function MotionProvider({ children, tokens }: MotionProviderProps) {
  const prefersReduced = useReducedMotion() === true;
  const reduced =
    tokens.reducedMotion === "always" ||
    (tokens.reducedMotion === "user" && prefersReduced);
  const state = useMemo<MotionState>(
    () =>
      Object.freeze({
        reduced,
        still: tokens.still,
        tempo: tokens.tempo,
        tokens,
      }),
    [reduced, tokens],
  );
  return <MotionContext value={state}>{children}</MotionContext>;
}

interface ThemeProviderProps {
  children?: ReactNode;
  components?: Partial<ThemeComponents>;
  icons?: ThemeIcons;
  motion?: MotionTokens;
  themes: readonly ThemeEntry[];
}

export function ThemeProvider({
  children,
  components,
  icons,
  motion,
  themes,
}: ThemeProviderProps) {
  const configs = useMemo(
    () => new Map(themes.map((entry) => [entry.id, entry.config])),
    [themes],
  );
  const inheritsMotion = use(MotionContext) !== NO_MOTION_PROVIDER;
  const providesMotion = Boolean(motion) || !inheritsMotion;
  const content = providesMotion ? (
    <MotionProvider tokens={motion ?? DEFAULT_MOTION}>
      {children}
    </MotionProvider>
  ) : (
    children
  );
  const parentComponents = use(ComponentsContext);
  const parentIcons = use(IconsContext);
  const parts = useMemo(
    () => mergeComponents(parentComponents, components),
    [components, parentComponents],
  );
  const names = useMemo(
    () => (icons ? Object.freeze({ ...parentIcons, ...icons }) : parentIcons),
    [icons, parentIcons],
  );
  return (
    <ThemeContext value={configs}>
      <ComponentsContext value={parts}>
        <IconsContext value={names}>{content}</IconsContext>
      </ComponentsContext>
    </ThemeContext>
  );
}

function missingTheme(id: string): Error {
  return new Error(
    `Theme "${id}" is missing. Ensure its theme configuration is provided to <ThemeProvider themes={[...]}> (e.g. in src/config/ or your theme setup).`,
  );
}

export function useTheme<S extends string>(
  spec: ThemeSpec<S, unknown>,
): ResolvedTheme<S> {
  const config = use(ThemeContext).get(spec.id);
  if (!config) throw missingTheme(spec.id);
  return {
    slots: config.slots,
    styles: config.styles ?? {},
  };
}

const motionTokens = new WeakMap<
  MotionState,
  MotionTokens & { readonly reduced: boolean }
>();

export function useMotionTokens<T extends MotionTokens = MotionTokens>(): T & {
  readonly reduced: boolean;
} {
  const state = use(MotionContext);
  const tokens = getOrInsert(motionTokens, state, () => ({
    ...state.tokens,
    reduced: state.reduced,
  }));
  return tokens as T & { readonly reduced: boolean };
}

const resolvedMotion = new WeakMap<MotionState, WeakMap<object, unknown>>();

function resolveModuleMotion(state: MotionState, motion: object): unknown {
  const byConfig = getOrInsert(resolvedMotion, state, () => new WeakMap());
  return getOrInsert(byConfig, motion, () => retimeModuleMotion(motion, state));
}

export function useModuleMotion<M>(spec: ThemeSpec<string, M>): M {
  const config = use(ThemeContext).get(spec.id);
  const state = use(MotionContext);
  if (!config) throw missingTheme(spec.id);
  if (!config.motion || typeof config.motion !== "object") {
    throw new Error(
      `Motion for theme "${spec.id}" is missing. Add \`motion\` to its defineTheme(...) next to \`slots\` (see docs/theming.md).`,
    );
  }
  return resolveModuleMotion(state, config.motion) as M;
}

export function useOptionalModuleMotion<M>(
  spec: ThemeSpec<string, M>,
): M | null {
  const motion = use(ThemeContext).get(spec.id)?.motion;
  const state = use(MotionContext);
  if (!motion || typeof motion !== "object") return null;
  return resolveModuleMotion(state, motion) as M;
}

interface ModuleMotionConfigProps {
  children?: ReactNode;
}

export function ModuleMotionConfig({ children }: ModuleMotionConfigProps) {
  const { tokens } = use(MotionContext);
  return (
    <MotionConfig reducedMotion={tokens.reducedMotion}>{children}</MotionConfig>
  );
}
