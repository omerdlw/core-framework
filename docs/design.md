# Design: the app's components, the framework's modules

> **Read this first if you need to:** understand why the framework ships no UI, give the modules (dock, modal, error screen, loading, media bar…) your own button, icon, spinner and tooltip, or name the icons they show.

---

## 1. The idea

The framework holds **no design and no UI components**. There is no CSS file, no colour or size token, no motion value, no icon set and no `Button`. The modules own their mechanics and take every class and every timing from the app's theme ([theming.md](./theming.md)).

A module does still need a few pieces to draw: a button, an icon, a spinner and a tooltip. It never imports them. It renders the component the app hands to `ThemeProvider`:

| Slot      | What a module passes it                                                                    | Without it                       |
| :-------- | :----------------------------------------------------------------------------------------- | :------------------------------- |
| `Button`  | `ThemeButtonProps`: button attributes, `data-*`, `ref`; the look is the theme slot's class | a plain `<button type="button">` |
| `Icon`    | `ThemeIconProps`: `icon` (a name), `size` in px, `className`, `color`, `style`, `onClick`  | nothing                          |
| `Spinner` | `ThemeSpinnerProps`: `className`, `size`                                                   | nothing                          |
| `Tooltip` | `ThemeTooltipProps`: the trigger as `children`, `text`, `className`, `sideOffset`          | the trigger alone                |

The component library belongs to the app. A new app copies it from the template's `src/design/components` as source and changes it freely.

---

## 2. Setup

```tsx
"use client";

import {
  ThemeProvider,
  type ThemeComponents,
} from "@omerdlw/base-framework/theme";
import { Button } from "@/design/components/button";
import { Icon } from "@/design/components/icon";
import { Spinner } from "@/design/components/loader";
import { Tooltip } from "@/design/components/tooltip";

const COMPONENTS: Partial<ThemeComponents> = { Button, Icon, Spinner, Tooltip };

const ICONS = {
  back: "solar:alt-arrow-left-bold",
  close: "solar:close-bold",
  error: "solar:danger-circle-bold",
  // …
};

export function DesignProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider components={COMPONENTS} icons={ICONS} themes={themes}>
      {children}
    </ThemeProvider>
  );
}
```

A nested `ThemeProvider` merges its `components` and `icons` over its parent's, so a subtree can swap one slot. Tooltip timing (open delay, skip window) belongs to the app's own tooltip provider.

---

## 3. Icons

When an app gives a module an icon (a dock card's `icon`, an action's `icon`), the module passes the string straight to the app's `Icon`.

The framework's own icons are named by **key** (`FrameworkIcon`). The app's `icons` map turns each key into a name its `Icon` understands. A key the map does not name is passed through unchanged.

| Key                                        | Where it shows                  |
| :----------------------------------------- | :------------------------------ |
| `close`                                    | modal close, dock surface close |
| `back`, `next`                             | dock controls, breadcrumbs      |
| `error`                                    | error boundary fallback         |
| `danger`, `forbidden`                      | route guard status cards        |
| `wifi`, `wifiOff`                          | online / offline status         |
| `play`, `pause`                            | dock header and media bar       |
| `rewind`, `forward`, `pip`, `repeat`       | media bar                       |
| `volumeMuted`, `volumeSmall`, `volumeLoud` | media bar volume                |

In a module of your own, draw with `ThemeButton`, `ThemeIcon`, `ThemeSpinner` and `ThemeTooltip` from `@omerdlw/base-framework/theme`. They read the same slots.

---

## 4. Recipes

`@omerdlw/base-framework/recipes` remains, and is server-safe: `defineRecipe`, `extendRecipe`, `compileRecipe`, `splitVariants`, `cn` and `createCn`. They are tools for writing the app's own component recipes; the framework defines none of its own.

---

## 5. Rules

1. **No design in the framework.** A class, a colour, a duration, a component or an icon name in `src/` is a bug; it belongs in the app.
2. **Modules draw through the slots.** Never import an app component into a module; use `ThemeButton`, `ThemeIcon`, `ThemeSpinner` and `ThemeTooltip`.
3. **Name framework icons by key.** A new icon that a module shows needs a new `FrameworkIcon` key and a row in section 3.
4. **Write classes literally.** Tailwind reads source files; a class built at runtime is never generated.
