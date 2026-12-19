import { pathOf } from "@/core/navigation/utils";
import { normalizePath } from "@/foundation/utils";

export function isSamePath(left: unknown, right: unknown): boolean {
  const normalizedLeft = normalizePath(left);
  const normalizedRight = normalizePath(right);
  return Boolean(
    normalizedLeft && normalizedRight && normalizedLeft === normalizedRight,
  );
}

export function isPathPrefix(
  candidatePath: unknown,
  pathname: unknown,
): boolean {
  const normalizedCandidate = normalizePath(candidatePath);
  const normalizedPathname = normalizePath(pathname);
  if (!normalizedCandidate || !normalizedPathname) return false;
  if (normalizedCandidate === normalizedPathname) return true;
  if (normalizedCandidate === "/") return normalizedPathname.startsWith("/");
  return normalizedPathname.startsWith(`${normalizedCandidate}/`);
}

export function getDockRoutePathname(
  pathname: string,
  transitionTo?: string | null,
): string {
  return transitionTo ? pathOf(transitionTo) : pathname;
}

export function isInlineActionPathMatch(
  path: unknown,
  pathname: unknown,
): boolean {
  return (
    isSamePath(path, pathname) || (path !== "/" && isPathPrefix(path, pathname))
  );
}

function withPrefix(value: string, prefix: string): string {
  if (!value) return "";
  return value.startsWith(prefix) ? value : `${prefix}${value}`;
}

export function getDockLocationKey({
  hash = "",
  pathname = "/",
  search = "",
}: {
  hash?: string;
  pathname?: string;
  search?: string;
} = {}): string {
  const normalizedPathname = String(pathname || "/").trim() || "/";
  const normalizedSearch = String(search || "").trim();
  const normalizedHash = String(hash || "").trim();
  const query = withPrefix(normalizedSearch, "?");
  const fragment = withPrefix(normalizedHash, "#");
  return `${normalizedPathname}${query}${fragment}`;
}
