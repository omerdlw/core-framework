"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  type KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { useScrollLock } from "@/react/hooks";
import { useIsClient } from "@/react/hooks/use-client-value";
import { ThemeIcon, useOptionalModuleMotion, useTheme } from "@/react/theme";

import { actionTheme, ITEM_ICON_SIZE } from "./constants";
import { useActionPalette, useActionRuntime } from "./hooks";
import { getActionSettings } from "./settings";
import {
  formatShortcut,
  groupEntries,
  onSurface,
  searchEntries,
} from "./state";
import type { ActionEntry, ActionPaletteGroup } from "./types";

function enabledItems(groups: readonly ActionPaletteGroup[]): ActionEntry[] {
  return groups.flatMap((group) =>
    group.items.filter((item) => item.enabled).map((item) => item.entry),
  );
}

function step(
  items: readonly ActionEntry[],
  current: string | null,
  delta: number,
): string | null {
  if (items.length === 0) return null;
  const index = items.findIndex((entry) => entry.id === current);
  const next =
    index === -1
      ? delta > 0
        ? 0
        : items.length - 1
      : (index + delta + items.length) % items.length;
  return items[next].id;
}

function PaletteIcon({
  className,
  icon,
}: {
  className: string;
  icon: ActionEntry["icon"];
}) {
  if (!icon) return null;
  return (
    <span aria-hidden className={className}>
      {typeof icon === "string" ? (
        <ThemeIcon icon={icon} size={ITEM_ICON_SIZE} />
      ) : (
        icon
      )}
    </span>
  );
}

function PaletteContent({ onClose }: { onClose: () => void }) {
  const { slots, styles } = useTheme(actionTheme);
  const { actions, store } = useActionRuntime();
  const settings = getActionSettings();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [entries] = useState(() =>
    onSurface(store.getSnapshot().entries, "palette"),
  );

  const groups = useMemo(
    () => groupEntries(searchEntries(entries, query)),
    [entries, query],
  );
  const selectable = useMemo(() => enabledItems(groups), [groups]);
  const current = selectable.some((entry) => entry.id === active)
    ? active
    : (selectable[0]?.id ?? null);

  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    inputRef.current?.focus();
    return () => previous?.focus();
  }, []);

  useEffect(() => {
    if (!current) return;
    document
      .getElementById(`${listId}-${current}`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [current, listId]);

  const select = (id: string) => {
    onClose();
    void actions.run(id, { source: "palette" });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive(step(selectable, current, event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (current) select(current);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "Tab") {
      event.preventDefault();
    }
  };

  return (
    <div
      aria-label={settings.placeholder}
      aria-modal="true"
      className={slots.palette}
      role="dialog"
      style={styles.palette}
    >
      <div className={slots.search} style={styles.search}>
        <input
          aria-activedescendant={current ? `${listId}-${current}` : undefined}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded="true"
          autoComplete="off"
          className={slots.input}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={settings.placeholder}
          ref={inputRef}
          role="combobox"
          spellCheck={false}
          style={styles.input}
          type="text"
          value={query}
        />
      </div>
      <div
        className={slots.list}
        id={listId}
        role="listbox"
        style={styles.list}
      >
        {groups.length === 0 ? (
          <div className={slots.empty} role="presentation" style={styles.empty}>
            {settings.emptyText}
          </div>
        ) : (
          groups.map((group) => (
            <div
              aria-label={group.name ?? undefined}
              key={group.name ?? ""}
              role="group"
            >
              {group.name && (
                <div
                  className={slots.group}
                  role="presentation"
                  style={styles.group}
                >
                  {group.name}
                </div>
              )}
              {group.items.map(({ enabled, entry }) => (
                <div
                  aria-disabled={!enabled || undefined}
                  aria-selected={entry.id === current}
                  className={slots.item}
                  data-active={entry.id === current}
                  data-danger={entry.danger || undefined}
                  data-disabled={!enabled || undefined}
                  id={`${listId}-${entry.id}`}
                  key={entry.id}
                  onClick={() => enabled && select(entry.id)}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => enabled && setActive(entry.id)}
                  role="option"
                  style={styles.item}
                >
                  <PaletteIcon className={slots.itemIcon} icon={entry.icon} />
                  <span className={slots.itemText}>
                    <span className={slots.itemLabel}>{entry.label}</span>
                    {entry.description && (
                      <span className={slots.itemDescription}>
                        {entry.description}
                      </span>
                    )}
                  </span>
                  {entry.shortcuts[0] && (
                    <kbd className={slots.itemShortcut}>
                      {formatShortcut(entry.shortcuts[0])}
                    </kbd>
                  )}
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ActionPalette() {
  const { close, isOpen } = useActionPalette();
  const client = useIsClient();
  const { slots, styles } = useTheme(actionTheme);
  const paletteMotion = useOptionalModuleMotion(actionTheme);
  useScrollLock(isOpen);

  if (!client) return null;
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          animate="visible"
          className={slots.backdrop}
          exit="exit"
          initial="hidden"
          key="action-palette"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
          style={styles.backdrop}
          variants={paletteMotion?.backdrop}
        >
          <motion.div
            animate="visible"
            exit="exit"
            initial="hidden"
            variants={paletteMotion?.palette}
          >
            <PaletteContent onClose={close} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
