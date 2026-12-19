import type { SceneBox, SceneDelta, SceneHandoff } from "./types";

export const SHARED_ATTRIBUTE = "data-scene-shared";
export const PART_ATTRIBUTE = "data-scene-part";

export function selectorFor(attribute: string, value: string): string {
  return `[${attribute}=${JSON.stringify(value)}]`;
}

export function boxOf(element: Element): SceneBox {
  const rect = element.getBoundingClientRect();
  return { height: rect.height, width: rect.width, x: rect.left, y: rect.top };
}

export function measureShared(
  document: Document,
  from: string,
): SceneHandoff | undefined {
  const boxes: Record<string, SceneBox> = {};
  for (const element of document.querySelectorAll(`[${SHARED_ATTRIBUTE}]`)) {
    const key = element.getAttribute(SHARED_ATTRIBUTE);
    if (key) boxes[key] = boxOf(element);
  }
  return Object.keys(boxes).length > 0 ? { boxes, from } : undefined;
}

export function deltaBetween(from: SceneBox, to: SceneBox): SceneDelta {
  return {
    scaleX: to.width > 0 ? from.width / to.width : 1,
    scaleY: to.height > 0 ? from.height / to.height : 1,
    x: from.x - to.x,
    y: from.y - to.y,
  };
}
