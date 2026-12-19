const IMAGE_SOURCE_PREFIXES = ["http://", "https://", "/", "data:image/"];
export function trimToNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- any value is accepted; objects become "[object Object]"
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function stripTrailingSlash(url: unknown): string {
  if (typeof url !== "string") return "";
  return url.replace(/\/+$/, "");
}

export function normalizePath(path: unknown): string {
  const trimmed = trimToNull(path);
  if (!trimmed) return "";
  if (trimmed === "/") return "/";
  return stripTrailingSlash(trimmed);
}

export function isImageIconSource(icon: unknown): boolean {
  return (
    typeof icon === "string" &&
    IMAGE_SOURCE_PREFIXES.some((prefix) => icon.startsWith(prefix))
  );
}
