import { defineQuery } from "@omerdlw/base-framework/data";
import { fetchResult } from "@omerdlw/base-framework/server";

interface ServerTime {
  time: string;
}

export const serverTimeQuery = defineQuery({
  load: (_params: void, { signal }) =>
    fetchResult<ServerTime>("/api/time", { signal }),
  name: "server-time",
  staleMs: 10_000,
});
