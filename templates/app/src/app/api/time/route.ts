import { cacheControl } from "@omerdlw/base-framework/server";

import { server } from "@/server/kit";

export const dynamic = "force-dynamic";

export const GET = server
  .named("Server time")
  .use(cacheControl("no-store"))
  .route(() => ({ time: new Date().toISOString() }));
