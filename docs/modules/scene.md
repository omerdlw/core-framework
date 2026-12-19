# Scene

> **Read this first if you need to:** animate a page in and out on route changes, hand an element's position from one page to the next, or plug GSAP, Motion or plain WAAPI into page transitions without the framework owning the animation.

The scene module is an orchestration layer. It decides **when** a page plays its entrance and exit, waits for them, cancels them, and carries shared element boxes across the trip. **What** moves and how is always your code: a step is a function that receives the page's elements and returns whatever your animation engine returns.

## 1. At a glance

| Item          | Value                                                                              |
| :------------ | :--------------------------------------------------------------------------------- |
| Import        | `@omerdlw/base-framework/scene`                                                    |
| Module id     | `scene` (`sceneModule`, optional; declares `uses: ["navigation"]`)                 |
| Renders       | Nothing                                                                            |
| Registry type | —                                                                                  |
| Page key      | —                                                                                  |
| Peers         | `navigation` (exit holds, payload handoff, arrival). Without it only `enter` runs. |
| Theme         | None. Values come from the app (`configureScene` or per-scene steps).              |
| DOM contracts | `data-scene-part`, `data-scene-shared`, `data-scene-phase` on the scene root       |
| Payload       | `NavigationPayload.scene` (`{ from, boxes }`)                                      |
| Tests         | `tests/modules/scene.test.ts`                                                      |

## 2. Mental model

```
 page A mounted ──▶ enter(ctx)            ctx.signal aborts on unmount
        │
 navigate("/b") ──▶ provide("scene") ──▶ boxes of every [data-scene-shared] on A
        │           hold(trip)       ──▶ exit(ctx) ──▶ router.push waits for it
        ▼
 page B mounted ──▶ enter(ctx)            ctx.from(key) / ctx.delta(key) read A's boxes
```

- One `useScene` call per page or layout section. Its `ref` marks the root.
- `enter` runs once the root mounts. `exit` runs as a navigation hold, so the route changes only after it finishes (capped by navigation's `maxHoldMs`).
- A step returns its playback: nothing, a promise, an object with `finished` (WAAPI `Animation`, Motion controls), a thenable timeline (GSAP), or an array of those. The scene waits for all of them.
- Every step gets an `AbortSignal`. When the scene is cancelled (unmount, superseded trip, exit starting during enter), the scene calls the first of `revert`, `cancel`, `kill` or `stop` on each returned object, so engine timelines stop and restore.
- Reduced motion (from the theme's motion tokens) and `disabled: true` skip both steps.

## 3. Quick start

```tsx
"use client";

import { useScene } from "@omerdlw/base-framework/scene";
import { gsap } from "gsap";

export function MovieView() {
  const scene = useScene({
    parts: ["poster", "title", "meta"],
    enter: ({ order, parts }) =>
      gsap.from(order.flatMap(parts), { opacity: 0, y: 24, stagger: 0.06 }),
    exit: ({ root }) => gsap.to(root, { opacity: 0, duration: 0.25 }),
  });

  return (
    <main ref={scene.ref}>
      <img {...scene.part("poster")} {...scene.shared("poster")} />
      <h1 {...scene.part("title")}>Title</h1>
      <p {...scene.part("meta")}>2024 · 2h 10m</p>
    </main>
  );
}
```

Install `navigationModule` for exits and handoffs. `sceneModule` is optional; listing it adds the development warning when navigation is missing.

## 4. Capabilities

| Capability               | How                                                                                          |
| :----------------------- | :------------------------------------------------------------------------------------------- |
| Entrance                 | `enter` step, runs when the root mounts.                                                     |
| Exit that blocks routing | `exit` step, registered as a navigation hold.                                                |
| Ordered parts            | `parts` lists names in play order; mark elements with `scene.part(name)`.                    |
| Shared elements          | `scene.shared(key)` on both pages; the next page reads `ctx.from(key)` and `ctx.delta(key)`. |
| App-wide defaults        | `configureScene({ enter, exit })`; a scene opts out with `enter: null` / `exit: null`.       |
| Any engine               | Return GSAP timelines, Motion controls, WAAPI animations or promises.                        |
| Cancellation             | `ctx.signal`, plus automatic `revert`/`cancel`/`kill`/`stop`.                                |
| Built-in steps           | `reveal` and `conceal` (WAAPI, values passed by the app).                                    |

## 5. API reference

### `useScene<P extends string>(options?): Scene<P>`

| Option     | Type                   | Default                        | Behaviour                                                       |
| :--------- | :--------------------- | :----------------------------- | :-------------------------------------------------------------- |
| `enter`    | `SceneStep<P> \| null` | `configureScene` default       | Entrance step. `null` turns the default off.                    |
| `exit`     | `SceneStep<P> \| null` | `configureScene` default       | Exit step, run as a navigation hold. `null` turns it off.       |
| `parts`    | `readonly P[]`         | `[]`                           | Play order, exposed as `ctx.order`.                             |
| `exitOn`   | `(trip) => boolean`    | trips that change the pathname | Which trips play the exit. Query-only trips skip it by default. |
| `disabled` | `boolean`              | `false`                        | Skip both steps; the root is marked `entered` at once.          |

Returns `{ ref, part(name), shared(key) }`. `ref` goes on the root element; `part` and `shared` return the data attributes to spread on children.

### `SceneContext<P>`

| Member            | Meaning                                                                                                           |
| :---------------- | :---------------------------------------------------------------------------------------------------------------- |
| `root`            | The element given to `ref`.                                                                                       |
| `order`           | The `parts` option.                                                                                               |
| `part(name)`      | First element marked with that part, or `null`.                                                                   |
| `parts(name)`     | Every element marked with that part.                                                                              |
| `shared(key)`     | The element marked `scene.shared(key)` inside the root.                                                           |
| `from(key)`       | The box (`x`, `y`, `width`, `height`) that key had on the previous page, or `null`.                               |
| `delta(key, el?)` | `{ x, y, scaleX, scaleY }` that maps the element (default `shared(key)`) onto its previous box, ready for a FLIP. |
| `signal`          | Aborts when the step is cancelled.                                                                                |
| `trip`            | The arriving trip in `enter`, the leaving trip in `exit`, `null` on a first load.                                 |

### `ScenePlayback`

`void | null | undefined | PromiseLike | { finished: PromiseLike } | readonly ScenePlayback[]`. Rejections count as finished; a step that throws is reported and the scene goes on.

### `configureScene(settings): () => void` and `getSceneSettings()`

Sets the default `enter` and `exit` for every scene. Returns a function that restores the previous defaults. Settings live on `globalThis`, so every entry point sees the same values.

### `reveal(options)` and `conceal(options)`

Built-in WAAPI steps. The framework ships no motion values, so the app passes them (seconds and CSS easings):

| Step      | Options                                               | Effect                                                                             |
| :-------- | :---------------------------------------------------- | :--------------------------------------------------------------------------------- |
| `reveal`  | `distance`, `duration`, `easing`, `stagger`, `delay?` | Fades and lifts each part in `order` (or the root when there are none), staggered. |
| `conceal` | `duration`, `easing`, `distance?`                     | Fades the root out and keeps the end state until the route changes.                |

### `SCENE_PHASE` and `sceneModule`

`SCENE_PHASE` holds the values of `data-scene-phase`: `entering`, `entered`, `exiting`, `exited`. `sceneModule` is the installable definition.

## 6. Behaviour details

- **Order of work on navigate:** the handoff getter measures every `[data-scene-shared]` element in the document when the trip begins, then holds run, then the router pushes. The measurement is the trip's `payload.scene`.
- **Enter is cut by exit:** if a trip starts while the entrance is still playing, the entrance is cancelled first.
- **Superseded trips:** the exit's signal follows the trip's signal; a newer trip aborts it and the phase goes back to `entered`.
- **Scenes that stay mounted:** a scene in a layout that played its exit enters again when the trip ends, after reverting its exit playback.
- **Same-path trips:** skipped by default (`exitOn`), so tabs and filters in the query do not replay the page.
- **No navigation module:** `enter` still runs, `trip` is `null`, and `exit` and the handoff are inactive.

## 7. Theming

Nothing to theme. Put the values next to the app's motion tokens, for example `src/design/motion/scene.ts`, and pass them to `reveal`/`conceal` or to your own steps.

## 8. Recipes and gotchas

**Shared poster with GSAP (FLIP):**

```ts
enter: ({ delta, shared }) => {
  const move = delta("poster");
  const poster = shared("poster");
  if (!move || !poster) return;
  return gsap.from(poster, {
    x: move.x,
    y: move.y,
    scaleX: move.scaleX,
    scaleY: move.scaleY,
    transformOrigin: "top left",
    duration: 0.5,
  });
};
```

**Motion:** return the controls from `animate(...)`; they have `finished` and `cancel`.

**App-wide default:** call `configureScene({ enter: reveal({...}), exit: conceal({...}) })` once in a client module; pages then only need `useScene({ parts })`.

- Keep one scene per page section; nested scenes each run their own steps.
- GSAP `from` tweens leave inline styles; returning the tween lets the scene `revert` it when cancelled.
- Exits are limited by `maxHoldMs`; keep them short.

## 9. File map

| File           | Responsibility                                               |
| :------------- | :----------------------------------------------------------- |
| `index.ts`     | Public exports.                                              |
| `module.tsx`   | `sceneModule` definition and `CoreModules` augmentation.     |
| `types.ts`     | Public types and the `NavigationPayload.scene` augmentation. |
| `constants.ts` | `SCENE_PHASE`.                                               |
| `hooks.ts`     | `useScene`: phases, enter, exit hold, handoff provider.      |
| `playback.ts`  | Waiting for and stopping engine playbacks.                   |
| `shared.ts`    | Data attributes, box measurement and deltas.                 |
| `presets.ts`   | `reveal` and `conceal`.                                      |
| `settings.ts`  | `configureScene` and `getSceneSettings`.                     |

## 10. Dependencies

- **Uses:** `navigation` through its public barrel (`useOptionalNavigation`, `useArrival`, `useNavigationState`), `useMotionTokens` from `theme`.
- **Used by:** nothing in the framework; pages and layouts call it.
