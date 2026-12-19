import type { ThemeButtonProps } from "@omerdlw/base-framework/theme";

export function Button({ type = "button", ...props }: ThemeButtonProps) {
  return <button type={type} {...props} />;
}
