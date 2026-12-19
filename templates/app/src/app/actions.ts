"use server";

import { limited } from "@/server/kit";

export const sayHello = limited.named("Say hello").action(
  (value: { name?: unknown }) =>
    typeof value?.name === "string" && value.name.trim().length > 0
      ? { name: value.name.trim() }
      : { name: "there" },
  ({ input }) => `Hello, ${input.name}!`,
);
