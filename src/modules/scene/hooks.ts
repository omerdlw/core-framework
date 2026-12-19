"use client";

import { usePathname } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { NavigationTrip } from "@/core/navigation/types";
import { isSamePathname, pathOf } from "@/core/navigation/utils";
import { report } from "@/foundation/utils";
import {
  useArrival,
  useNavigationState,
  useOptionalNavigation,
} from "@/modules/navigation";
import { useMotionTokens } from "@/react/theme";

import { SCENE_PHASE } from "./constants";
import { play, stopAll } from "./playback";
import { getSceneSettings } from "./settings";
import {
  boxOf,
  deltaBetween,
  measureShared,
  PART_ATTRIBUTE,
  selectorFor,
  SHARED_ATTRIBUTE,
} from "./shared";
import type {
  Scene,
  SceneContext,
  SceneOptions,
  ScenePlayback,
  SceneStep,
} from "./types";

const PHASE_ATTRIBUTE = "scenePhase";
const NO_PARTS: readonly never[] = Object.freeze([]);

function leavesPage(trip: NavigationTrip): boolean {
  return !isSamePathname(pathOf(trip.to), pathOf(trip.from));
}

function createSceneContext<P extends string>(
  root: HTMLElement,
  order: readonly P[],
  signal: AbortSignal,
  trip: NavigationTrip | null,
): SceneContext<P> {
  const boxes = trip?.payload.scene?.boxes ?? null;
  const shared = (key: string) =>
    root.querySelector<HTMLElement>(selectorFor(SHARED_ATTRIBUTE, key));
  return {
    delta(key, element) {
      const from = boxes?.[key];
      const target = element ?? shared(key);
      return from && target ? deltaBetween(from, boxOf(target)) : null;
    },
    from: (key) => boxes?.[key] ?? null,
    order,
    part: (name) =>
      root.querySelector<HTMLElement>(selectorFor(PART_ATTRIBUTE, name)),
    parts: (name) =>
      Array.from(
        root.querySelectorAll<HTMLElement>(selectorFor(PART_ATTRIBUTE, name)),
      ),
    root,
    shared,
    signal,
    trip,
  };
}

interface Running {
  readonly done: Promise<unknown>;
  readonly playback: ScenePlayback;
}

function run<P extends string>(
  step: SceneStep<P>,
  context: SceneContext<P>,
): Running {
  let playback: ScenePlayback;
  try {
    playback = step(context);
  } catch (error) {
    report("Scene step", error);
    return { done: Promise.resolve(), playback: undefined };
  }
  return { done: play(playback, context.signal), playback };
}

function markPhase(root: HTMLElement, phase: string): void {
  root.dataset[PHASE_ATTRIBUTE] = phase;
}

function linkedController(parent?: AbortSignal): AbortController {
  const controller = new AbortController();
  if (parent?.aborted) controller.abort(parent.reason);
  else
    parent?.addEventListener("abort", () => controller.abort(parent.reason), {
      once: true,
    });
  return controller;
}

export function useScene<P extends string = string>(
  options: SceneOptions<P> = {},
): Scene<P> {
  const settings = getSceneSettings();
  const enter =
    options.enter === undefined
      ? (settings.enter as SceneStep<P> | null)
      : options.enter;
  const exit =
    options.exit === undefined
      ? (settings.exit as SceneStep<P> | null)
      : options.exit;
  const order = options.parts ?? NO_PARTS;
  const exitOn = options.exitOn ?? leavesPage;
  const { reduced } = useMotionTokens();
  const still = reduced || options.disabled === true;
  const navigation = useOptionalNavigation();
  const pathname = usePathname();
  const arrival = useArrival();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const entering = useRef<AbortController | null>(null);
  const exiting = useRef<AbortController | null>(null);
  const exited = useRef<{ playback: ScenePlayback; trip: number } | null>(null);
  const activeTrip = useNavigationState((state) => state.active?.id ?? null);

  const restore = useEffectEvent(() => {
    const left = exited.current;
    exited.current = null;
    if (left) stopAll(left.playback);
  });

  const startEnter = useEffectEvent((element: HTMLElement) => {
    restore();
    if (still || !enter) {
      markPhase(element, SCENE_PHASE.ENTERED);
      return;
    }
    const controller = new AbortController();
    entering.current = controller;
    markPhase(element, SCENE_PHASE.ENTERING);
    void run(
      enter,
      createSceneContext(element, order, controller.signal, arrival),
    ).done.then(() => {
      if (entering.current === controller) {
        entering.current = null;
        if (!controller.signal.aborted) markPhase(element, SCENE_PHASE.ENTERED);
      }
    });
  });

  useLayoutEffect(() => {
    if (!root) return;
    startEnter(root);
    return () => {
      entering.current?.abort();
      entering.current = null;
    };
  }, [root]);

  const startExit = useEffectEvent((trip: NavigationTrip) => {
    if (!root || !exit || still || !exitOn(trip)) return;
    entering.current?.abort();
    entering.current = null;
    restore();
    const controller = linkedController(trip.signal);
    exiting.current = controller;
    markPhase(root, SCENE_PHASE.EXITING);
    const running = run(
      exit,
      createSceneContext(root, order, controller.signal, trip),
    );
    return running.done.finally(() => {
      if (exiting.current !== controller) return;
      exiting.current = null;
      if (controller.signal.aborted) {
        markPhase(root, SCENE_PHASE.ENTERED);
        return;
      }
      exited.current = { playback: running.playback, trip: trip.id };
      markPhase(root, SCENE_PHASE.EXITED);
    });
  });

  const hasExit = Boolean(exit);
  useEffect(() => {
    if (!hasExit) return;
    return navigation.hold((trip) => startExit(trip));
  }, [hasExit, navigation]);

  const resume = useEffectEvent((active: number | null) => {
    const left = exited.current;
    if (!root || !left || active === left.trip) return;
    startEnter(root);
  });
  useEffect(() => resume(activeTrip), [activeTrip]);

  const measure = useEffectEvent(() =>
    typeof document === "undefined"
      ? undefined
      : measureShared(document, pathname),
  );
  useEffect(() => navigation.provide("scene", () => measure()), [navigation]);

  return {
    part: (name) => ({ [PART_ATTRIBUTE]: name }),
    ref: setRoot,
    shared: (key) => ({ [SHARED_ATTRIBUTE]: key }),
  };
}
