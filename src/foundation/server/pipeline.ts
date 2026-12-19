import type { ServerCall, Step, StepOutcome } from "./types";

export function runSteps(
  steps: readonly Step[],
  call: ServerCall,
  context: object,
  last: (context: object) => Promise<StepOutcome>,
  index = 0,
): Promise<StepOutcome> {
  if (index >= steps.length) return last(context);
  const step = steps[index];
  let used = false;
  const next = (added?: object) => {
    if (used) throw new Error(`Server step ${index + 1} called next() twice`);
    used = true;
    return runSteps(
      steps,
      call,
      added ? { ...context, ...added } : context,
      last,
      index + 1,
    );
  };
  return Promise.resolve(step({ call, context, next }));
}
