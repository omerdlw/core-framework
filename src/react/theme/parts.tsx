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

export interface ThemeButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  [data: `data-${string}`]: string | number | boolean | undefined;
  ref?: Ref<HTMLButtonElement>;
}

export interface ThemeIconProps {
  className?: string;
  color?: string;
  icon: string;
  onClick?: MouseEventHandler<HTMLElement>;
  size?: number;
  style?: CSSProperties;
}

export interface ThemeSpinnerProps {
  className?: string;
  size?: number;
}

export interface ThemeTooltipProps {
  children: ReactElement;
  className?: string;
  sideOffset?: number;
  text?: ReactNode;
}

export interface ThemeComponents {
  Button: ComponentType<ThemeButtonProps>;
  Icon: ComponentType<ThemeIconProps>;
  Spinner: ComponentType<ThemeSpinnerProps>;
  Tooltip: ComponentType<ThemeTooltipProps>;
}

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

export function mergeComponents(
  parent: ThemeComponents,
  own: Partial<ThemeComponents> | undefined,
): ThemeComponents {
  return own ? Object.freeze({ ...parent, ...own }) : parent;
}

export function useThemeComponents(): ThemeComponents {
  return use(ComponentsContext);
}

export function useIconName(): (source: string) => string {
  const icons = use(IconsContext);
  return (source) => icons[source as FrameworkIcon] ?? source;
}

export function ThemeIcon({ icon, ...props }: ThemeIconProps) {
  const { Icon } = use(ComponentsContext);
  const name = useIconName();
  return <Icon icon={name(icon)} {...props} />;
}

export function ThemeButton(props: ThemeButtonProps) {
  const { Button } = use(ComponentsContext);
  return <Button {...props} />;
}

export function ThemeSpinner(props: ThemeSpinnerProps) {
  const { Spinner } = use(ComponentsContext);
  return <Spinner {...props} />;
}

export function ThemeTooltip(props: ThemeTooltipProps) {
  const { Tooltip } = use(ComponentsContext);
  return <Tooltip {...props} />;
}
