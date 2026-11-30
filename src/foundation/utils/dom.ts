import { stripTrailingSlash } from "./string";

/**
 * True when running in a browser (a `window` exists), false during SSR.
 */
export const isBrowser: boolean = typeof window !== "undefined";

// ---- Global scroll lock ----

const LOCKED_OVERFLOW = "hidden";
const LOCKED_OVERSCROLL = "none";

interface ScrollStyles {
  overflow: string;
  overscrollBehavior: string;
}

// Reference count of holders, and the inline styles to restore at zero.
let globalScrollLockCount = 0;
let globalScrollLockStyles: ScrollStyles | null = null;

// Only <html> is locked: its overflow goes to the viewport. Hiding <body>'s
// overflow as well would make <body> a scroll container of its own, and every
// `position: sticky` element would stick to it (scrolled to 0) instead of the
// viewport, jumping while the lock is held.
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

/**
 * Locks page scrolling and returns a release function. Locks are
 * reference-counted, so scrolling returns once every holder has released.
 */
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

// ---- Location ----

/**
 * The public site URL from `NEXT_PUBLIC_SITE_URL` without a trailing slash,
 * falling back to localhost.
 */
export function getSiteUrl(): string {
  return stripTrailingSlash(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  );
}

/**
 * The current path plus query string in the browser, or "/" during SSR.
 */
export function getCurrentPath(): string {
  if (!isBrowser) return "/";
  return `${window.location.pathname}${window.location.search}`;
}
