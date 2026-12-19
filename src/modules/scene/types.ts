import type { NavigationTrip } from "@/core/navigation/types";

export interface SceneBox {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
}

export interface SceneHandoff {
  readonly boxes: Readonly<Record<string, SceneBox>>;
  readonly from: string;
}

export interface SceneDelta {
  readonly scaleX: number;
  readonly scaleY: number;
  readonly x: number;
  readonly y: number;
}

export interface SceneContext<P extends string = string> {
  delta(key: string, element?: Element | null): SceneDelta | null;
  from(key: string): SceneBox | null;
  readonly order: readonly P[];
  part(name: P): HTMLElement | null;
  parts(name: P): HTMLElement[];
  readonly root: HTMLElement;
  shared(key: string): HTMLElement | null;
  readonly signal: AbortSignal;
  readonly trip: NavigationTrip | null;
}

export type ScenePlayback =
  | void
  | null
  | undefined
  | PromiseLike<unknown>
  | { readonly finished: PromiseLike<unknown> }
  | readonly ScenePlayback[];

export type SceneStep<P extends string = string> = (
  context: SceneContext<P>,
) => ScenePlayback;

export interface SceneSettings {
  enter: SceneStep | null;
  exit: SceneStep | null;
}

export interface SceneOptions<P extends string = string> {
  disabled?: boolean;
  enter?: SceneStep<P> | null;
  exit?: SceneStep<P> | null;
  exitOn?: (trip: NavigationTrip) => boolean;
  parts?: readonly P[];
}

export interface Scene<P extends string = string> {
  part(name: P): { "data-scene-part": P };
  ref(element: HTMLElement | null): void;
  shared(key: string): { "data-scene-shared": string };
}

export interface RevealOptions {
  delay?: number;
  distance: number;
  duration: number;
  easing: string;
  stagger: number;
}

export interface ConcealOptions {
  distance?: number;
  duration: number;
  easing: string;
}

declare module "@omerdlw/base-framework/navigation" {
  interface NavigationPayload {
    scene?: SceneHandoff;
  }
}
