import { stripTrailingSlash } from "./string";

export const isBrowser: boolean = typeof window !== "undefined";

const LOCKED_OVERFLOW = "hidden";
const LOCKED_OVERSCROLL = "none";

interface ScrollStyles {
  overflow: string;
  overscrollBehavior: string;
}

let globalScrollLockCount = 0;
let globalScrollLockStyles: ScrollStyles | null = null;

function readScrollStyles(): ScrollStyles {
  const { style } = document.documentElement;
  return {
    overflow: style.overflow,
    overscrollBehavior: style.overscrollBehavior,
  };
}

function lockScroll(): void {
  const { style } = document.documentElement;
  style.overflow = LOCKED_OVERFLOW;
  style.overscrollBehavior = LOCKED_OVERSCROLL;
}

function restoreScrollStyles(styles: ScrollStyles): void {
  const { style } = document.documentElement;
  style.overflow = styles.overflow;
  style.overscrollBehavior = styles.overscrollBehavior;
}

export function acquireGlobalScrollLock(): () => void {
  if (typeof document === "undefined") return () => {};

  if (globalScrollLockCount === 0) globalScrollLockStyles = readScrollStyles();

  globalScrollLockCount += 1;
  lockScroll();

  let released = false;
  return () => {
    if (released) return;
    released = true;
    globalScrollLockCount = Math.max(0, globalScrollLockCount - 1);
    if (globalScrollLockCount > 0 || !globalScrollLockStyles) return;

    restoreScrollStyles(globalScrollLockStyles);
    globalScrollLockStyles = null;
  };
}

export function getSiteUrl(): string {
  return stripTrailingSlash(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  );
}

export function getCurrentPath(): string {
  if (!isBrowser) return "/";
  return `${window.location.pathname}${window.location.search}`;
}
