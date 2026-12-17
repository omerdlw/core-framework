"use client";

import {
  cancelFrame,
  frame,
  type FrameData,
  type MotionValue,
  type Transition,
  useMotionValue,
  useReducedMotionConfig,
} from "motion/react";
import { useEffect, useLayoutEffect, useRef } from "react";

interface SpringShape {
  stiffness: number;
  damping: number;
  mass: number;
}

/* A transition the deck has no spring for still moves at this pace. */
const FALLBACK_SECONDS = 0.4;
/* Under this distance (px) and speed (px/s) the size is at rest. */
const REST_DISTANCE = 0.01;
const REST_SPEED = 0.05;
/* The most a frame may advance, and the step it is integrated in. */
const MAX_FRAME = 1 / 20;
const STEP = 1 / 240;
/*
 * How long (s) the pull takes to reach a new mark. A mark that moves at once
 * changed the spring's force at once, and a speed that turns in a frame reads
 * as a kick: the deck caught when a surface started, and again when its body
 * came in and its mark leapt. The pull eases onto the mark instead, so the
 * force, and the speed's turn, ramp.
 */
const AIM_LAG = 0.05;
/* The screen's frame, in ms: learned as it runs, between 144 Hz and 30 Hz. */
const FIRST_INTERVAL = 1000 / 60;
const MIN_INTERVAL = 1000 / 144;
const MAX_INTERVAL = 1000 / 30;

/** The time of the frame being drawn: the same for every callback in it. */
function frameTime(): number {
  const time =
    typeof document === "undefined" ? null : document.timeline?.currentTime;
  return typeof time === "number" ? time : performance.now();
}

/**
 * The frame loop's own clock is read when its callback runs, which wanders a
 * few milliseconds around the screen's refresh, and further when the page is
 * busy. The screen still shows a frame on every refresh, so a spring advanced
 * by that time moved unevenly: a late frame then an early one read as two
 * frames, then none. Time here is the frame's own time (the timeline's, set
 * once per frame at its start), counted in whole frames of the screen.
 *
 * A run is timed from the frame it starts in. Its first step can come in that
 * same frame (the loop flushing at once) and again at the next one: timed from
 * nothing, each took a frame, and the deck leapt two frames in one. Timed from
 * its start, the first is no time and the next is one frame. A timeline left
 * stale by an idle page still gives no more than a frame.
 */
function createFrameClock() {
  let interval = FIRST_INTERVAL;
  let last = frameTime();
  let first = true;
  return () => {
    const now = frameTime();
    let delta = now - last;
    last = now;
    if (delta <= 0) return 0;
    if (first) {
      first = false;
      delta = Math.min(delta, interval);
    }
    const frames = Math.max(1, Math.round(delta / interval));
    const measured = delta / frames;
    if (measured >= MIN_INTERVAL && measured <= MAX_INTERVAL)
      interval += (measured - interval) * 0.1;
    return (frames * interval) / 1000;
  };
}

const clamp = (min: number, max: number, value: number) =>
  Math.min(max, Math.max(min, value));

/**
 * The spring a transition describes, in the terms motion itself uses: a
 * visual duration and a bounce, or a stiffness and a damping. A tween is run
 * as a spring that takes about as long.
 */
function springOf(transition: Transition | undefined): SpringShape {
  const t = (transition ?? {}) as Record<string, unknown>;
  const mass = typeof t.mass === "number" ? t.mass : 1;
  if (typeof t.stiffness === "number" || typeof t.damping === "number") {
    const stiffness = typeof t.stiffness === "number" ? t.stiffness : 100;
    const damping = typeof t.damping === "number" ? t.damping : 10;
    return { stiffness, damping, mass };
  }
  const seconds =
    typeof t.visualDuration === "number"
      ? t.visualDuration
      : typeof t.duration === "number" && t.duration > 0
        ? t.duration
        : FALLBACK_SECONDS;
  const bounce = typeof t.bounce === "number" ? t.bounce : 0;
  const root = (2 * Math.PI) / (seconds * 1.2);
  const stiffness = root * root;
  const damping = 2 * clamp(0.05, 1, 1 - bounce) * Math.sqrt(stiffness * mass);
  return { stiffness, damping, mass };
}

/**
 * One length of the deck (its width or its height), on a spring that follows
 * its mark.
 *
 * Declarative `animate` starts a new animation whenever the mark moves: a
 * phase of the surface's choreography, or the content's height measured a
 * frame late. Each new animation began a frame behind, so the deck caught for
 * a frame every time its mark moved, and with each phase's spring its speed
 * broke as well. Here one spring runs from the first move to rest: a new mark
 * or a new spring only changes where it pulls and how hard, never where it is
 * or how fast it goes, and it comes to rest on the mark without a last step.
 */
export function useDockSize(
  target: number,
  transition: Transition,
): MotionValue<number> {
  const value = useMotionValue(target);
  const state = useRef({
    target,
    aim: target,
    velocity: 0,
    spring: springOf(transition),
  });
  const running = useRef<((data: FrameData) => void) | null>(null);
  const reduceMotion = useReducedMotionConfig();

  useLayoutEffect(() => {
    state.current.spring = springOf(transition);
  });

  useLayoutEffect(() => {
    const live = state.current;
    live.target = target;
    if (reduceMotion) {
      if (running.current) cancelFrame(running.current);
      running.current = null;
      live.aim = target;
      live.velocity = 0;
      value.set(target);
      return;
    }
    if (running.current || value.get() === target) return;

    const tick = createFrameClock();
    const step = () => {
      const { stiffness, damping, mass } = live.spring;
      let left = Math.min(tick(), MAX_FRAME);
      let position = value.get();
      let { aim, velocity } = live;
      while (left > 0) {
        const dt = Math.min(STEP, left);
        aim += (live.target - aim) * (1 - Math.exp(-dt / AIM_LAG));
        const force = -stiffness * (position - aim) - damping * velocity;
        velocity += (force / mass) * dt;
        position += velocity * dt;
        left -= dt;
      }
      if (
        Math.abs(position - live.target) < REST_DISTANCE &&
        Math.abs(aim - live.target) < REST_DISTANCE &&
        Math.abs(velocity) < REST_SPEED
      ) {
        live.aim = live.target;
        live.velocity = 0;
        value.set(live.target);
        if (running.current) cancelFrame(running.current);
        running.current = null;
        return;
      }
      live.aim = aim;
      live.velocity = velocity;
      value.set(position);
    };
    running.current = step;
    frame.update(step, true);
  }, [reduceMotion, target, value]);

  useEffect(
    () => () => {
      if (running.current) cancelFrame(running.current);
      running.current = null;
    },
    [],
  );

  return value;
}
