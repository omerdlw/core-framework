"use client";

import { Icon as Iconify } from "@iconify-icon/react";
import type { ThemeIconProps } from "@omerdlw/base-framework/theme";

export function Icon({
  className,
  color,
  icon,
  onClick,
  size = 20,
  style,
}: ThemeIconProps) {
  return (
    <Iconify
      className={className}
      height={size}
      icon={icon}
      onClick={onClick}
      style={{ color, ...style }}
      width={size}
    />
  );
}
