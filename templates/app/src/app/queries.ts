import { defineQuery } from "@omerdlw/base-framework/data";

interface ServerTime {
  time: string;
}

export const serverTimeQuery = defineQuery<void, ServerTime>({
  load: async (_params, { signal }) => {
    const response = await fetch("/api/time", { signal });
    return (await response.json()) as ServerTime;
  },
  name: "server-time",
  staleMs: 10_000,
});
