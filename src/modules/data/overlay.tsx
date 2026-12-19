"use client";

import { useNavigationIntent } from "@/modules/navigation";

import { useDataClient } from "./hooks";
import { matchRoute } from "./keys";
import { getDataSettings } from "./settings";
import type { QueryParams, QueryRoute } from "./types";

export function DataPrefetch() {
  const client = useDataClient();
  useNavigationIntent((pathname) => {
    for (const query of getDataSettings().prefetch) {
      if (!query.route) continue;
      const params = matchRoute<QueryParams>(
        query.route as QueryRoute<QueryParams>,
        pathname,
      );
      if (params !== null) void client.prefetch(query, params);
    }
  });
  return null;
}
