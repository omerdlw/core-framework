import { extendTailwindMerge } from "tailwind-merge";

import { type Classes, joinClasses } from "./recipe";

export interface MergeVocabulary {
  readonly theme?: Readonly<Record<string, readonly string[]>>;
  readonly classGroups?: Readonly<Record<string, readonly string[]>>;
}

export function createCn(
  vocabulary: MergeVocabulary = {},
): (...inputs: Classes[]) => string {
  const merge = extendTailwindMerge({
    extend: {
      theme: vocabulary.theme ?? {},
      classGroups: Object.fromEntries(
        Object.entries(vocabulary.classGroups ?? {}).map(([group, names]) => [
          group,
          [...names],
        ]),
      ),
    },
  });
  return (...inputs) => merge(joinClasses(...inputs));
}

export const cn = createCn();
