import type { ComponentType, CSSProperties, MouseEventHandler } from "react";

export const Icon: ComponentType<{
  className?: string;
  height?: number;
  icon: string;
  onClick?: MouseEventHandler<HTMLElement>;
  style?: CSSProperties;
  width?: number;
}>;
