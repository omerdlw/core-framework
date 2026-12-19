import { DEFAULT_SURFACES } from "./constants";
import type { Action, ActionConfig } from "./types";

export function defineAction(config: ActionConfig): Action {
  const action: Action = Object.freeze({
    ...config,
    in: Object.freeze([...(config.in ?? DEFAULT_SURFACES)]),
    with: (overrides: Partial<ActionConfig>) =>
      defineAction({ ...config, ...overrides }),
  });
  return action;
}
