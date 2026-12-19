import type { QueryParams, QueryRoute } from "./types";

function normalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
        .map((key) => [
          key,
          normalize((value as Record<string, unknown>)[key]),
        ]),
    );
  }
  return value;
}

export function stableKey(name: string, params: unknown): string {
  return params === undefined
    ? name
    : `${name}:${JSON.stringify(normalize(params))}`;
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function segmentsOf(path: string): string[] {
  return path.split("?")[0].split("#")[0].split("/").filter(Boolean);
}

export function matchRoute<P extends QueryParams>(
  route: QueryRoute<P>,
  pathname: string,
): P | null {
  if (typeof route === "function") return route(pathname);
  const pattern = segmentsOf(route);
  const actual = segmentsOf(pathname);
  if (pattern.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (let index = 0; index < pattern.length; index += 1) {
    const expected = pattern[index];
    const segment = actual[index];
    if (expected.startsWith(":")) params[expected.slice(1)] = decode(segment);
    else if (expected !== segment) return null;
  }
  return params as unknown as P;
}
