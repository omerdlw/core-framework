"use client";

import {
  type ButtonHTMLAttributes,
  type ComponentType,
  type CSSProperties,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
  type Ref,
  use,
} from "react";

import { getOrCreateGlobalContext } from "@/react/context";

// The framework draws no UI of its own. Where a module needs a button, an
// icon, a spinner or a tooltip it renders the component the app hands to
// `ThemeProvider` (`components`), and names its own icons by key (`icons`).

/**
 * Props a module passes to the app's button. Module buttons carry no variant:
 * the look comes from the module theme's slot in `className`.
 */
export interface ThemeButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  [data: `data-${string}`]: string | number | boolean | undefined;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * Props a module passes to the app's icon: an icon name (the app's own, or
 * one of the framework's keys already resolved through `icons`) and a size in px.
 */
export interface ThemeIconProps {
  className?: string;
  color?: string;
  icon: string;
  onClick?: MouseEventHandler<HTMLElement>;
  size?: number;
  style?: CSSProperties;
}

/**
 * Props a module passes to the app's spinner.
 */
export interface ThemeSpinnerProps {
  className?: string;
  size?: number;
}

/**
 * Props a module passes to the app's tooltip; `children` is the trigger.
 */
export interface ThemeTooltipProps {
  children: ReactElement;
  className?: string;
  sideOffset?: number;
  text?: ReactNode;
}

/**
 * The components the modules draw with. Each one is optional: without it a
 * module renders a plain `<button>`, no icon, no spinner and no tooltip.
 */
export interface ThemeComponents {
  Button: ComponentType<ThemeButtonProps>;
  Icon: ComponentType<ThemeIconProps>;
  Spinner: ComponentType<ThemeSpinnerProps>;
  Tooltip: ComponentType<ThemeTooltipProps>;
}

/**
 * The icons the framework's own modules show, by key. The app maps each key
 * to an icon name its `Icon` understands; an unmapped key draws nothing.
 */
export type FrameworkIcon =
  | "back"
  | "close"
  | "danger"
  | "error"
  | "forbidden"
  | "forward"
  | "next"
  | "pause"
  | "pip"
  | "play"
  | "repeat"
  | "rewind"
  | "volumeLoud"
  | "volumeMuted"
  | "volumeSmall"
  | "wifi"
  | "wifiOff";

/**
 * The app's icon name for each framework icon key.
 */
export type ThemeIcons = Readonly<Partial<Record<FrameworkIcon, string>>>;

function PlainButton({ type = "button", ...props }: ThemeButtonProps) {
  return <button type={type} {...props} />;
}

const Nothing = () => null;

function Untipped({ children }: ThemeTooltipProps) {
  return children;
}

const PLAIN: ThemeComponents = Object.freeze({
  Button: PlainButton,
  Icon: Nothing,
  Spinner: Nothing,
  Tooltip: Untipped,
});

const NO_ICONS: ThemeIcons = Object.freeze({});

export const ComponentsContext = getOrCreateGlobalContext<ThemeComponents>(
  "ThemeComponentsContext",
  PLAIN,
);

export const IconsContext = getOrCreateGlobalContext<ThemeIcons>(
  "ThemeIconsContext",
  NO_ICONS,
);

/**
 * Merges the app's components over the plain ones (or over the ones a parent
 * provider already set).
 */
export function mergeComponents(
  parent: ThemeComponents,
  own: Partial<ThemeComponents> | undefined,
): ThemeComponents {
  return own ? Object.freeze({ ...parent, ...own }) : parent;
}

/**
 * The components the modules draw with.
 */
export function useThemeComponents(): ThemeComponents {
  return use(ComponentsContext);
}

/**
 * Resolves a framework icon key to the app's icon name; any other string (an
 * icon name the app gave a module) passes through unchanged.
 */
export function useIconName(): (source: string) => string {
  const icons = use(IconsContext);
  return (source) => icons[source as FrameworkIcon] ?? source;
}

/**
 * Draws an icon by name or framework key with the app's `Icon`.
 */
export function ThemeIcon({ icon, ...props }: ThemeIconProps) {
  const { Icon } = use(ComponentsContext);
  const name = useIconName();
  return <Icon icon={name(icon)} {...props} />;
}

/**
 * Draws a module button with the app's `Button`.
 */
export function ThemeButton(props: ThemeButtonProps) {
  const { Button } = use(ComponentsContext);
  return <Button {...props} />;
}

/**
 * Draws a spinner with the app's `Spinner`.
 */
export function ThemeSpinner(props: ThemeSpinnerProps) {
  const { Spinner } = use(ComponentsContext);
  return <Spinner {...props} />;
}

/**
 * Wraps a trigger in the app's `Tooltip`.
 */
export function ThemeTooltip(props: ThemeTooltipProps) {
  const { Tooltip } = use(ComponentsContext);
  return <Tooltip {...props} />;
}
