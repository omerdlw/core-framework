import type {
  ConcealOptions,
  RevealOptions,
  SceneContext,
  ScenePlayback,
  SceneStep,
} from "./types";

function targets<P extends string>(context: SceneContext<P>): HTMLElement[] {
  const ordered = context.order.flatMap((name) => context.parts(name));
  return ordered.length > 0 ? ordered : [context.root];
}

function canAnimate(element: HTMLElement): boolean {
  return typeof element.animate === "function";
}

export function reveal({
  delay = 0,
  distance,
  duration,
  easing,
  stagger,
}: RevealOptions): SceneStep {
  return (context): ScenePlayback =>
    targets(context)
      .filter(canAnimate)
      .map((element, index) =>
        element.animate(
          [
            { opacity: 0, transform: `translate3d(0, ${distance}px, 0)` },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          {
            delay: (delay + index * stagger) * 1000,
            duration: duration * 1000,
            easing,
            fill: "backwards",
          },
        ),
      );
}

export function conceal({
  distance = 0,
  duration,
  easing,
}: ConcealOptions): SceneStep {
  return (context): ScenePlayback =>
    canAnimate(context.root)
      ? context.root.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 0, transform: `translate3d(0, ${-distance}px, 0)` },
          ],
          { duration: duration * 1000, easing, fill: "forwards" },
        )
      : undefined;
}
