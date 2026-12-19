import type { ThemeTooltipProps } from "@omerdlw/base-framework/theme";

export function Tooltip({
  children,
  className = "",
  sideOffset = 8,
  text,
}: ThemeTooltipProps) {
  if (!text) return children;
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        className={`pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 rounded-full bg-zinc-800 px-3 py-1 text-xs whitespace-nowrap text-zinc-100 opacity-0 transition-opacity group-hover/tip:opacity-100 ${className}`}
        role="tooltip"
        style={{ marginBottom: sideOffset }}
      >
        {text}
      </span>
    </span>
  );
}
