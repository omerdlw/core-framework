# Base App

A Next.js starter on [`@omerdlw/base-framework`](https://github.com/omerdlw/Base-Framework).

```bash
npm install
npm run dev
```

## Layout

```text
src/app         Routes and the providers that install the framework's modules
src/design      The look of the app: components, themes, motion, layers
```

| File                               | What it holds                                                          |
| :--------------------------------- | :--------------------------------------------------------------------- |
| `src/app/providers.tsx`            | The installed modules and the dock's fixed cards                       |
| `src/app/home.tsx`                 | A page that declares its dock card with `usePage`, a toast and a modal |
| `src/design/provider.tsx`          | `ThemeProvider` with the components, icons, motion and themes          |
| `src/design/components/`           | `Button`, `Icon`, `Spinner`, `Tooltip`, the parts the modules draw     |
| `src/design/themes/`               | One theme per module: its classes and its motion                       |
| `src/design/motion/`               | Motion tokens (`defineMotion`) and each module's motion                |
| `src/design/tones.ts`, `layers.ts` | Shared surfaces and the stacking order                                 |
| `src/design/dock.css`              | The few rules the dock needs from CSS, such as hiding ghost cards      |

## Adding a module

Install it in `src/app/providers.tsx`, then give it a theme in `src/design/themes/` and list it in `src/design/themes/index.ts`. A module without its theme fails at mount and names the theme it needs.

Read `AGENTS.md` before asking an AI assistant to work here.
