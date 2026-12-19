# Action

> **Read this first if you need to:** define something the user can do once and offer it from the dock, the right-click menu, a keyboard shortcut and a Cmd+K command palette without wiring each place by hand.

An action is one definition: an id, a label, an icon, an optional shortcut and a `run` function. Pages register the actions they offer while they are mounted. The module keeps them in one list; the dock, the context menu and the palette read that list, and one key listener runs their shortcuts.

## 1. At a glance

| Item          | Value                                                                                 |
| :------------ | :------------------------------------------------------------------------------------ |
| Import        | `@omerdlw/base-framework/action`                                                      |
| Module id     | `action` (`actionModule`)                                                             |
| Renders       | `ActionOverlay`: one `keydown` listener and the command palette (portalled to `body`) |
| Registry type | —                                                                                     |
| Page key      | —                                                                                     |
| Peers         | None. `dock` and `contextMenu` read it (`uses: ["action"]`).                          |
| Theme         | `actionTheme` (`action`): palette slots, optional `motion` (`backdrop`, `palette`)    |
| DOM           | Palette rows carry `data-active`, `data-danger`, `data-disabled`                      |
| Tests         | `tests/modules/action.test.ts`                                                        |

## 2. Mental model

```
 useActions([...]) ──▶ action store (latest registration of an id wins)
                           │
        ┌──────────────────┼───────────────────┬────────────────────┐
        ▼                  ▼                   ▼                    ▼
  dock commands     context menu rows     keydown listener     Cmd+K palette
  in: ["dock"]      in: ["menu"]          shortcut             in: ["palette"] (default)
        └──────────────────┴─────── run(id, { source }) ───────────┘
```

- `in` says where an action shows. The default is the palette only, so the dock and the menu stay short; add `"dock"` and `"menu"` where an action belongs there.
- A shortcut works wherever the action is registered, whatever `in` says.
- `when` hides an action everywhere, `enabled: false` keeps it visible but inactive. Both can be functions, read when a surface shows or a key is pressed.
- `run` always calls the latest closure the page rendered, so actions do not re-register on every render.

## 3. Quick start

```tsx
"use client";

import { useActions } from "@omerdlw/base-framework/action";

export function MovieView({ movie }: { movie: Movie }) {
  useActions([
    {
      id: "list.add",
      label: "Add to list",
      icon: "lucide:plus",
      shortcut: "l",
      in: ["dock", "menu", "palette"],
      run: () => addToList(movie),
    },
    {
      id: "movie.share",
      label: "Share",
      icon: "lucide:share",
      group: "Movie",
      run: () => share(movie),
    },
  ]);
  return <main>…</main>;
}
```

Install the module and give it a theme:

```tsx
const modules = [actionModule, dockModule, contextMenuModule /* … */];
const themes = [defineTheme(actionTheme, { slots: { … }, motion: … }) /* … */];
```

## 4. Capabilities

| Capability         | How                                                                                                                                                             |
| :----------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dock command       | `in` includes `"dock"`; shown after the page's own context actions, tooltip shows the shortcut. Give it an `icon`.                                              |
| Context menu row   | `in` includes `"menu"`; added under a separator to the menu that wins, or shown alone when no menu matches. A menu config with `actions: false` keeps them out. |
| Keyboard shortcut  | `shortcut: "l"` or `["mod+s", "ctrl+s"]`; skipped while typing unless the combo has a modifier.                                                                 |
| Command palette    | `mod+k` (Cmd on macOS, Ctrl elsewhere) toggles it; search over label, description, group and `keywords`.                                                        |
| Run from code      | `useRunAction()(id)` or `useActionActions().run(id, { source })`.                                                                                               |
| Shared definitions | `defineAction(config)` at module level, `.with({...})` for variants.                                                                                            |
| App-wide actions   | Call `useActions` in a layout or a client component inside the providers.                                                                                       |

## 5. API reference

### `useActions(actions)` and `useAction(action)`

Registers the actions while the component is mounted. `false`, `null` and `undefined` entries are skipped, so `cond && {...}` works. Re-registers only when what a surface shows changes (id, label, icon, group, order, `in`, shortcut, keywords, or a boolean `enabled`/`when`).

### `ActionConfig`

| Field         | Type                                                   | Default       | Meaning                                                     |
| :------------ | :----------------------------------------------------- | :------------ | :---------------------------------------------------------- |
| `id`          | `string`                                               | —             | Unique id. A later registration of the same id wins.        |
| `label`       | `string`                                               | —             | Text in the menu and palette, dock tooltip.                 |
| `run`         | `(context) => unknown`                                 | —             | Runs the action; a returned promise is awaited.             |
| `icon`        | `ReactNode` (icon names go through the theme's `Icon`) | `null`        | Icon in every surface.                                      |
| `in`          | `("dock" \| "menu" \| "palette")[]`                    | `["palette"]` | Where it shows.                                             |
| `shortcut`    | `string \| string[] \| null`                           | `null`        | Same syntax as `useHotkey` (`mod`, `ctrl`, `alt`, `shift`). |
| `group`       | `string \| null`                                       | `null`        | Palette section heading.                                    |
| `description` | `string \| null`                                       | `null`        | Second line in the palette.                                 |
| `keywords`    | `string[]`                                             | `[]`          | Extra search words.                                         |
| `order`       | `number`                                               | `0`           | Sort order; equal orders keep registration order.           |
| `danger`      | `boolean`                                              | `false`       | Danger styling in the menu and palette.                     |
| `enabled`     | `boolean \| () => boolean`                             | `true`        | Inactive when false.                                        |
| `when`        | `boolean \| () => boolean`                             | `true`        | Hidden everywhere when false.                               |

`run` receives `{ source, event }`, where `source` is `"dock"`, `"menu"`, `"palette"`, `"shortcut"` or `"call"`.

### Other exports

| Export                                                                                                    | Purpose                                                                                                          |
| :-------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `defineAction(config)`                                                                                    | Frozen definition with `in` filled in and `.with(overrides)`.                                                    |
| `useActionEntries(surface?)`                                                                              | Registered actions, optionally only those visible on a surface.                                                  |
| `useRunAction()`                                                                                          | `run(id, context?) → Promise<boolean>`; false when missing, hidden, disabled or failed.                          |
| `useActionPalette()`                                                                                      | `{ isOpen, open, close, toggle }`.                                                                               |
| `useActionActions()`, `useActionRuntime()`                                                                | The runtime (inert when the module is not installed).                                                            |
| `configureActions(options)`                                                                               | `palette`, `paletteShortcut` (`null` turns the key off), `placeholder`, `emptyText`. Returns a restore function. |
| `formatShortcut(combo, mac?)`                                                                             | `"mod+shift+k"` → `⌘⇧K` or `Ctrl+Shift+K`.                                                                       |
| `actionTheme`, `ACTION_SURFACE`, `actionModule`, `ActionOverlay`, `ActionProvider`, `createActionRuntime` | Building blocks and constants.                                                                                   |

## 6. Behaviour details

- **Shortcut order:** the most recently registered matching action runs; hidden or disabled actions are skipped. While the palette is open, only the palette key works.
- **Text fields:** a shortcut without `mod`, `ctrl` or `alt` does nothing while an input, textarea, select or editable element has focus.
- **Palette keys:** arrows move over enabled rows, Enter runs, Escape or a click on the backdrop closes, Tab stays in the search field. Focus returns to where it was. The page cannot scroll while it is open.
- **Ranking:** exact label, label prefix, word prefix, label contains, then description/group/keywords, then letters in order.
- **Errors:** a throwing or rejecting `run` is reported and `run` resolves `false`.
- **Without the module:** hooks are inert, the dock and the menu show only their own entries.

## 7. Theming

Slots: `backdrop`, `palette`, `search`, `input`, `list`, `group`, `item`, `itemIcon`, `itemText`, `itemLabel`, `itemDescription`, `itemShortcut`, `empty`. `motion` is optional: `backdrop` and `palette` variants (`hidden`, `visible`, `exit`); without it the palette appears and disappears at once. The starter app has a full theme in `src/design/themes/action.ts`.

## 8. Recipes and gotchas

- **Shared definition with page data:** `const addToList = defineAction({ id: "list.add", label: "Add to list", run: () => {} });` then `useActions([addToList.with({ run: () => add(movie) })])`.
- **Conditional:** `useActions([isOwner && { id: "post.delete", label: "Delete", danger: true, run }])`.
- **Turn the palette off:** `configureActions({ palette: false })`; shortcuts, dock and menu keep working.
- Dock commands show only an icon, so give dock actions one.

## 9. File map

| File           | Responsibility                                                        |
| :------------- | :-------------------------------------------------------------------- |
| `index.ts`     | Public exports.                                                       |
| `module.tsx`   | `actionModule` and the `CoreModules` augmentation.                    |
| `types.ts`     | Public types and theme slots.                                         |
| `constants.ts` | Theme spec, surfaces, defaults, inert actions.                        |
| `context.tsx`  | `ActionContext`, `ActionProvider`, `createActionRuntime`.             |
| `define.ts`    | `defineAction`.                                                       |
| `hooks.ts`     | `useActions`, `useActionEntries`, `useRunAction`, `useActionPalette`. |
| `state.ts`     | Entries, ordering, search, shortcut labels.                           |
| `settings.ts`  | `configureActions`.                                                   |
| `shortcuts.ts` | The key listener.                                                     |
| `palette.tsx`  | The command palette.                                                  |
| `overlay.tsx`  | `ActionOverlay`; loads the palette lazily.                            |

## 10. Dependencies

- **Uses:** nothing but the kernel, `react/hooks` (`matchesHotkey`, `isEditableTarget`, `useScrollLock`) and `react/theme`.
- **Used by:** `dock` (`commands/actions.ts`) and `contextMenu` (`actions.ts`), through this module's barrel.
