import {
  createServer,
  memoryRateStore,
  rateLimit,
  sameOrigin,
} from "@omerdlw/base-framework/server";

const rates = memoryRateStore();

export const server = createServer({ name: "Base App" }).use(sameOrigin());

export const limited = server.use(
  rateLimit({ limit: 30, scope: "writes", store: rates }),
);
