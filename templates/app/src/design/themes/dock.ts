import { dockTheme } from "@omerdlw/base-framework/dock";
import { defineTheme } from "@omerdlw/base-framework/theme";

import { LAYER } from "../layers";
import { dockMotion } from "../motion/dock";
import { BACKDROP, MUTED, SHELL, SKELETON, WELL } from "../tones";

const CENTER = "flex items-center justify-center";
const INNER = "rounded-2xl";
const TIP =
  "rounded-full bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100";
const CONTROL_BUTTON = `${CENTER} relative size-9 shrink-0 cursor-pointer rounded-full ${MUTED} ${SHELL}`;
const ROUND_BUTTON = `${CENTER} relative size-8 cursor-pointer rounded-full ${MUTED} ${WELL}`;
const ACTIVE =
  "data-[active=true]:bg-sky-400/15 data-[active=true]:text-sky-300";

export const dockThemeConfig = defineTheme(dockTheme, {
  slots: {
    stack:
      "dock-root @container fixed inset-x-0 bottom-2 mx-auto touch-manipulation select-none",
    backdrop: `fixed inset-0 cursor-pointer ${BACKDROP}`,

    card: [
      `dock-card group @container absolute h-auto w-full cursor-pointer overflow-hidden rounded-[28px] p-3 ${SHELL}`,
      "data-[anchored=true]:cursor-default",
      "data-[placement=top]:inset-0 data-[placement=top]:h-full data-[placement=bottom]:bottom-0 data-[placement=float]:top-0",
    ].join(" "),
    cardContent: "flow-root w-full",
    cardSurface: `w-full ${INNER}`,
    cardShelf: "",
    cardStandard: "w-full",
    cardHud: "relative flex w-full items-center justify-between",
    cardBody: "relative flex h-auto w-full flex-col gap-2.5",
    cardFooter: "relative w-full overflow-visible has-[>:empty]:hidden",
    cardAction: "flow-root overflow-visible",

    bannerRoot:
      "pointer-events-none absolute inset-0 overflow-hidden select-none",
    bannerSharpImage: "absolute inset-0",
    bannerScrim: "pointer-events-none absolute inset-0 bg-zinc-950/60",
    surfaceLoader: `${CENTER} min-h-40 w-full p-8`,

    header: "relative min-h-12 w-full",
    headerRow: "relative flex w-full items-center gap-2.5",
    headerIcon: `${CENTER} relative shrink-0`,
    headerIconEmpty: "size-12",
    headerBody:
      "relative flex w-full flex-1 items-center justify-between gap-2.5 overflow-hidden",
    headerText: "flex h-full min-w-0 flex-1 flex-col justify-center",
    headerTitleRow: "flex items-center gap-1.5",
    headerTitle: "text-[15px]",
    title: "truncate font-semibold",
    titleWrap: "relative overflow-hidden",
    description: "relative min-h-5 w-full overflow-hidden text-sm",
    descriptionText:
      "text-zinc-400 data-[multiline=false]:truncate data-[multiline=true]:break-words data-[multiline=true]:whitespace-normal",

    icon: "dock-picture relative size-12 shrink-0",
    iconMotion: "size-full",
    iconImage: `size-12 shrink-0 ${INNER} bg-cover bg-center bg-no-repeat`,
    iconGlyph: `${CENTER} size-12 shrink-0 ${INNER} text-zinc-100 ${WELL}`,
    iconGlyphInner: `${CENTER} shrink-0`,
    iconButton: "size-full cursor-pointer p-0 focus:outline-none select-none",
    iconBadge: `${CENTER} absolute -right-1 -bottom-1 size-6 overflow-hidden rounded-full bg-zinc-800 text-[11px] leading-none font-bold tabular-nums text-zinc-100`,
    iconOverlay: `${CENTER} absolute -right-1.5 -bottom-1.5 size-6 overflow-hidden rounded-full data-[interactive=true]:cursor-pointer`,
    iconOverlayImage:
      "size-full rounded-full bg-cover bg-center bg-no-repeat ring-1 ring-inset ring-white/20",
    iconOverlayGlyph: `${CENTER} text-zinc-100`,

    commandBar: "relative flex shrink-0 items-center",
    commandTooltip: "hidden",
    command: `${CENTER} relative size-9 cursor-pointer rounded-full ${MUTED} active:bg-white/10 select-none`,
    commandBadge: `${CENTER} absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full bg-sky-400 px-1 text-[11px] leading-none font-semibold tabular-nums text-zinc-950`,

    compact: "",
    compactFrame: "",
    compactView: "",
    compactActions: "",
    compactDivider: "",
    compactStatus: "",
    compactStatusIcon: "",
    compactStatusText: "",

    statusCard: SHELL,
    statusIcon: "bg-white/5 text-zinc-100",
    statusTitle: "text-zinc-100",
    statusDescription: "text-zinc-400",

    surfaceHost: `@container relative w-full ${INNER}`,
    surfaceHostInner: "w-full",
    surfaceShell: `@container relative flex flex-col ${INNER}`,
    surfaceBody: `@container w-full ${INNER}`,

    controls:
      "dock-controls pointer-events-none absolute inset-x-0 bottom-[calc(100%+12px)] flex items-center justify-center gap-1 select-none",
    controlAction:
      "pointer-events-none flex min-w-0 flex-1 items-start justify-center",
    controlBack: "hidden",
    controlClose:
      "pointer-events-auto shrink-0 sr-only focus-within:not-sr-only",
    controlButton: CONTROL_BUTTON,
    controlBackIcon: "rtl:rotate-180",
    controlHeaderButton: `pointer-events-auto ${CONTROL_BUTTON} disabled:pointer-events-none disabled:opacity-50 data-[text=true]:h-9 data-[text=true]:w-auto data-[text=true]:px-4 data-[text=true]:text-sm data-[text=true]:font-medium data-[text=true]:whitespace-nowrap`,
    controlRadiusSingle: "rounded-full",
    controlRadiusFirst: "rounded-full",
    controlRadiusLast: "rounded-full",
    controlRadiusMiddle: "rounded-full",

    extensions: "",
    extensionsLeft: "",
    extensionsCenterLayer: "",
    extensionsCenter: "",
    extensionsRight: "",
    extensionPill: "",
    extensionBare: "",

    scrubber:
      "group absolute inset-x-0 top-0 h-3 cursor-pointer touch-none overflow-hidden select-none",
    scrubberTrack: "absolute inset-x-0 top-0 h-1 w-full bg-white/15",
    scrubberProgress:
      "h-full w-full origin-left bg-zinc-400 group-hover:bg-zinc-100",
    scrubberTooltip: `pointer-events-none absolute top-3 -translate-x-1/2 tabular-nums ${TIP}`,

    media: "flex w-full items-center justify-between gap-2 select-none",
    mediaGroup: "flex items-center gap-1.5",
    mediaSpeed: `${CENTER} h-8 cursor-pointer rounded-full px-3.5 text-xs font-medium tabular-nums select-none ${MUTED} ${WELL} ${ACTIVE}`,
    mediaSkip: ROUND_BUTTON,
    mediaToggle: `${ROUND_BUTTON} ${ACTIVE}`,
    mediaMute: `${CENTER} size-5 cursor-pointer p-0 ${MUTED}`,
    mediaVolume: `group flex h-8 items-center gap-1.5 rounded-full px-3 select-none ${WELL}`,
    mediaVolumeTrack:
      "group/track relative flex h-6 w-16 cursor-pointer touch-none items-center select-none sm:w-20",
    mediaVolumeRail:
      "relative h-1.5 w-full overflow-hidden rounded-full bg-white/15",
    mediaVolumeFill: "h-full origin-left rounded-full bg-zinc-400",
    mediaVolumeThumb:
      "pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-100 opacity-0 transition-opacity group-hover/track:opacity-100 data-[active=true]:opacity-100",

    breadcrumbs: `absolute inset-x-0 top-[calc(100%+6px)] flex h-10 w-full items-center justify-center rounded-full px-5 text-xs select-none ${SHELL}`,
    breadcrumbsNav: "flex items-center gap-1.5 overflow-x-auto",
    breadcrumbsEllipsis: "px-0.5 text-zinc-500 select-none",
    breadcrumbsItem: "flex items-center gap-1.5",
    breadcrumbsCurrent: "max-w-44 truncate font-medium text-zinc-100",
    breadcrumbsLink: "max-w-36 truncate text-zinc-400 hover:text-zinc-100",
    breadcrumbsSeparator: `${CENTER} shrink-0 text-zinc-500 rtl:rotate-180`,

    loading: "flex min-h-12 w-full items-center gap-2.5",
    loadingIcon: `${SKELETON} size-12 shrink-0 ${INNER}`,
    loadingText: "flex min-w-0 flex-1 flex-col justify-center gap-1.5",
    loadingTitle: `${SKELETON} h-3.5 w-36 max-w-[60%] rounded-full`,
    loadingDescription: `${SKELETON} h-3 w-56 max-w-[85%] rounded-full`,
    loadingAction: `${SKELETON} h-10 w-full ${INNER}`,

    action: `${CENTER} h-10 w-full cursor-pointer gap-2 ${INNER} px-4 text-sm font-medium select-none`,
    actionActive: "bg-zinc-100 text-zinc-950 hover:bg-white",
    actionFill: "min-w-0 flex-1 justify-center whitespace-nowrap",
    actionLabel: "truncate",
    actionMuted: `${MUTED} ${WELL}`,
    actionRow: "flex w-full items-center gap-2.5",
    actionStack: "flex flex-col gap-2.5",
    actionSurface: WELL,
  },
  styles: {
    stack: {
      zIndex: LAYER.DOCK,
      maxWidth: "100vw",
      contain: "layout",
      borderRadius: 28,
    },
    backdrop: { zIndex: LAYER.DOCK_BACKDROP },
    cardFooter: { zIndex: LAYER.DOCK_CARD_CONTENT },
    bannerRoot: { zIndex: LAYER.DOCK_CARD_BACKGROUND },
    iconBadge: { zIndex: LAYER.DOCK_CARD_BADGE },
    iconOverlay: { zIndex: LAYER.DOCK_CARD_BADGE },
    scrubber: { zIndex: LAYER.DOCK_CARD_MEDIA },
    controls: { zIndex: LAYER.DOCK_SURFACE_POPOVER },
    controlButton: { zIndex: LAYER.DOCK_SURFACE_CONTROL },
    controlHeaderButton: { zIndex: LAYER.DOCK_SURFACE_CONTROL },
    breadcrumbs: { zIndex: LAYER.DOCK_BREADCRUMBS },
  },
  motion: dockMotion,
});
