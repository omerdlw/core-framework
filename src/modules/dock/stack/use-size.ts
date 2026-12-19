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

const FALLBACK_SECONDS = 0.4;
const REST_DISTANCE = 0.01;
const REST_SPEED = 0.05;
const MAX_FRAME = 1 / 20;
const STEP = 1 / 240;
const AIM_LAG = 0.05;
const FIRST_INTERVAL = 1000 / 60;
const MIN_INTERVAL = 1000 / 144;
const MAX_INTERVAL = 1000 / 30;

function frameTime(): number {
  const time =
    typeof document === "undefined" ? null : document.timeline?.currentTime;
  return typeof time === "number" ? time : performance.now();
}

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
