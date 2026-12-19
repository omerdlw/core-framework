import { report } from "@/foundation/utils";

import { DEFAULT_SURFACES } from "./constants";
import type {
  ActionCheck,
  ActionConfig,
  ActionEntry,
  ActionPaletteGroup,
  ActionRunContext,
  ActionSurface,
} from "./types";

const MATCH_SCORE = Object.freeze({
  EXACT: 100,
  PREFIX: 80,
  WORD: 60,
  INCLUDES: 40,
  DETAIL: 20,
  FUZZY: 10,
});

const MODIFIER_LABELS: Record<string, { mac: string; other: string }> = {
  alt: { mac: "⌥", other: "Alt" },
  cmd: { mac: "⌘", other: "Ctrl" },
  control: { mac: "⌃", other: "Ctrl" },
  ctrl: { mac: "⌃", other: "Ctrl" },
  meta: { mac: "⌘", other: "Ctrl" },
  mod: { mac: "⌘", other: "Ctrl" },
  option: { mac: "⌥", other: "Alt" },
  shift: { mac: "⇧", other: "Shift" },
};

const KEY_LABELS: Record<string, string> = {
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  arrowup: "↑",
  enter: "↵",
  esc: "Esc",
  escape: "Esc",
  space: "Space",
};

export function check(value: ActionCheck | undefined, fallback = true) {
  if (value === undefined) return fallback;
  if (typeof value !== "function") return value;
  try {
    return Boolean(value());
  } catch (error) {
    report("Action check", error);
    return false;
  }
}

export function toShortcuts(
  shortcut: ActionConfig["shortcut"],
): readonly string[] {
  if (!shortcut) return [];
  return (typeof shortcut === "string" ? [shortcut] : shortcut).filter(
    (combo) => combo.trim().length > 0,
  );
}

export function toEntry(read: () => ActionConfig): ActionEntry {
  const config = read();
  return Object.freeze({
    danger: config.danger === true,
    description: config.description ?? null,
    group: config.group ?? null,
    icon: config.icon ?? null,
    id: config.id,
    in: Object.freeze([...(config.in ?? DEFAULT_SURFACES)]),
    isEnabled: () => check(read().enabled),
    isVisible: () => check(read().when),
    keywords: Object.freeze([...(config.keywords ?? [])]),
    label: config.label,
    order: config.order ?? 0,
    run: (context: ActionRunContext) => read().run(context),
    shortcuts: Object.freeze([...toShortcuts(config.shortcut)]),
  });
}

export function signatureOf(config: ActionConfig): string {
  return JSON.stringify([
    config.id,
    config.label,
    typeof config.icon === "string" ? config.icon : Boolean(config.icon),
    config.description ?? null,
    config.group ?? null,
    config.danger === true,
    config.order ?? 0,
    config.in ?? DEFAULT_SURFACES,
    config.keywords ?? [],
    toShortcuts(config.shortcut),
    typeof config.enabled === "boolean" ? config.enabled : "fn",
    typeof config.when === "boolean" ? config.when : "fn",
  ]);
}

export function latestById(
  registrations: readonly ActionEntry[],
): readonly ActionEntry[] {
  const byId = new Map<string, ActionEntry>();
  for (const entry of registrations) {
    byId.delete(entry.id);
    byId.set(entry.id, entry);
  }
  return Object.freeze(
    [...byId.values()]
      .map((entry, index) => ({ entry, index }))
      .sort(
        (left, right) =>
          left.entry.order - right.entry.order || left.index - right.index,
      )
      .map(({ entry }) => entry),
  );
}

export function onSurface(
  entries: readonly ActionEntry[],
  surface: ActionSurface,
): ActionEntry[] {
  return entries.filter(
    (entry) => entry.in.includes(surface) && entry.isVisible(),
  );
}

function isSubsequence(needle: string, haystack: string): boolean {
  let position = 0;
  for (const char of haystack) {
    if (char === needle[position]) position += 1;
    if (position === needle.length) return true;
  }
  return needle.length === 0;
}

export function scoreEntry(entry: ActionEntry, query: string): number {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return MATCH_SCORE.EXACT;
  const label = entry.label.toLocaleLowerCase();
  if (label === needle) return MATCH_SCORE.EXACT;
  if (label.startsWith(needle)) return MATCH_SCORE.PREFIX;
  if (label.split(/\s+/).some((word) => word.startsWith(needle))) {
    return MATCH_SCORE.WORD;
  }
  if (label.includes(needle)) return MATCH_SCORE.INCLUDES;
  const details = [entry.description, entry.group, ...entry.keywords]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.toLocaleLowerCase());
  if (details.some((value) => value.includes(needle))) {
    return MATCH_SCORE.DETAIL;
  }
  return isSubsequence(needle.replace(/\s+/g, ""), label)
    ? MATCH_SCORE.FUZZY
    : 0;
}

export function searchEntries(
  entries: readonly ActionEntry[],
  query: string,
): ActionEntry[] {
  return entries
    .map((entry, index) => ({ entry, index, score: scoreEntry(entry, query) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map(({ entry }) => entry);
}

export function groupEntries(
  entries: readonly ActionEntry[],
): ActionPaletteGroup[] {
  const groups = new Map<
    string | null,
    ActionPaletteGroup["items"][number][]
  >();
  for (const entry of entries) {
    const items = groups.get(entry.group) ?? [];
    items.push({ enabled: entry.isEnabled(), entry });
    groups.set(entry.group, items);
  }
  return [...groups].map(([name, items]) => ({ items, name }));
}

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /mac|iphone|ipad|ipod/i.test(
    navigator.platform || navigator.userAgent,
  );
}

export function formatShortcut(combo: string, mac = isMacPlatform()): string {
  const parts = combo
    .split("+")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  const labels = parts.map((part, index) => {
    const modifier = index < parts.length - 1 ? MODIFIER_LABELS[part] : null;
    if (modifier) return mac ? modifier.mac : modifier.other;
    return KEY_LABELS[part] ?? (part.length === 1 ? part.toUpperCase() : part);
  });
  return labels.join(mac ? "" : "+");
}
