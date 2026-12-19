# Data

> **Read this first if you need to:** load data for a page with caching, share one request between components, refresh data in the background, reload it when something changes, or start loading a page's data while the user is still hovering its link.

The data module is a small query cache. A query is defined once (a name and a `load` function); components read it with `useQuery`. The cache shares in-flight requests, keeps results for later visits, refreshes stale data in the background, reloads queries when named events fire, and can warm a page's data on link intent through the navigation module.

## 1. At a glance

| Item          | Value                                                                       |
| :------------ | :-------------------------------------------------------------------------- |
| Import        | `@omerdlw/base-framework/data`                                              |
| Module id     | `data` (`dataModule`, `uses: ["navigation"]`)                               |
| Renders       | `DataPrefetch` (returns `null`; listens to navigation intent)               |
| Registry type | —                                                                           |
| Page key      | —                                                                           |
| Peers         | `navigation` for intent prefetch. Without it everything else works.         |
| Theme         | None                                                                        |
| Events        | Reads any event a query lists in `invalidateOn`; mutations can emit events. |
| Tests         | `tests/modules/data.test.ts`                                                |

## 2. Mental model

```
 defineQuery({ name, load })            one cache per DataProvider (dataModule)
        │                                 key = name + params (property order does not matter)
 useQuery(query, params) ──▶ entry ──▶ fresh?  yes ─▶ cached data
                                  │           no  ─▶ load once, every reader waits on the same request
                                  ├─ watched + stale on focus / reconnect / interval ─▶ reload in the background
                                  ├─ globalEvents event in invalidateOn ─▶ reload
                                  └─ nobody watching for cacheMs ─▶ dropped
 hover <a href="/movie/7"> ─▶ navigation intent ─▶ configureData({ prefetch }) route "/movie/:id" ─▶ load { id: "7" }
```

- `load` can return data or a framework `Result`; a failure result becomes `status: "error"` with its `error`, a success result is unwrapped to its `data`.
- Thrown errors are reported, retried `retry` times with a growing wait, then shown as errors.
- While data reloads, the old data stays visible (`fetching: true`).

## 3. Quick start

```ts
import { defineQuery } from "@omerdlw/base-framework/data";

export const movieQuery = defineQuery<{ id: string }, Movie>({
  name: "movie",
  load: ({ id }, { signal }) =>
    fetch(`/api/movies/${id}`, { signal }).then((r) => r.json()),
  route: "/movie/:id",
  staleMs: 60_000,
  invalidateOn: ["MOVIE_UPDATED"],
});
```

```tsx
"use client";

import { useQuery } from "@omerdlw/base-framework/data";

export function MovieView({ id }: { id: string }) {
  const movie = useQuery(movieQuery, { id });
  if (movie.status === "error") return <p>Could not load the movie.</p>;
  if (!movie.data) return <Skeleton />;
  return <h1>{movie.data.title}</h1>;
}
```

```tsx
const modules = [navigationModule, dataModule /* … */];
configureData({ prefetch: [movieQuery] });
```

## 4. Capabilities

| Capability          | How                                                                                                         |
| :------------------ | :---------------------------------------------------------------------------------------------------------- |
| Shared requests     | Same query and params share one request and one cache entry.                                                |
| Freshness           | `staleMs` (default 30 s); fresh data is reused without loading.                                             |
| Background refresh  | `refresh.focus` and `refresh.reconnect` (default on), `refresh.intervalMs` while watched.                   |
| Event invalidation  | `invalidateOn: ["EVENT"]`; `globalEvents.emit("EVENT")` reloads watched entries and marks the rest stale.   |
| Manual invalidation | `useInvalidate()(query, params?)`, `client.invalidate`.                                                     |
| Mutations           | `useMutation(run, { invalidates, emits, onSuccess, onError })`.                                             |
| Direct writes       | `client.set(query, params, value \| updater)` for optimistic updates.                                       |
| Server data         | `useQuery(query, params, { initial })` shows data from a server component at once and skips the first load. |
| Paging              | `keepPrevious: true` keeps the last data on screen while the next params load.                              |
| Link intent         | `route` plus `configureData({ prefetch: [...] })`; hovering, focusing or pressing a matching link loads it. |

## 5. API reference

### `defineQuery<P, T>(config)`

| Option         | Type                                               | Default                | Meaning                                                                  |
| :------------- | :------------------------------------------------- | :--------------------- | :----------------------------------------------------------------------- |
| `name`         | `string`                                           | —                      | Cache key prefix and the name used by `invalidate`.                      |
| `load`         | `(params, { signal }) => T \| Promise<T>`          | —                      | Loads the data; `signal` aborts when the request is replaced or dropped. |
| `staleMs`      | `number`                                           | `30_000`               | How long data counts as fresh.                                           |
| `cacheMs`      | `number`                                           | `300_000`              | How long an unwatched entry is kept.                                     |
| `retry`        | `number`                                           | `0`                    | Extra tries after a thrown error (400 ms, 800 ms, …).                    |
| `refresh`      | `{ focus?, reconnect?, intervalMs? }`              | `true`, `true`, `null` | Background reloads while watched.                                        |
| `invalidateOn` | `string[]`                                         | `[]`                   | `globalEvents` names that reload the query.                              |
| `route`        | `"/path/:param"` or `(pathname) => params \| null` | `null`                 | Params to prefetch for a link's pathname.                                |

### `useQuery(query, params, options?)`

`params` of `null` (or `enabled: false`) waits without loading. Options: `initial`, `keepPrevious`, `enabled`. Returns:

| Field       | Meaning                                              |
| :---------- | :--------------------------------------------------- |
| `status`    | `"idle"`, `"loading"`, `"ready"` or `"error"`.       |
| `data`      | The last loaded data, kept during reloads.           |
| `error`     | The thrown error or the failure result's `error`.    |
| `fetching`  | A request is running.                                |
| `stale`     | The data is older than `staleMs` or was invalidated. |
| `updatedAt` | When the data last loaded (ms).                      |
| `refresh()` | Loads again now; resolves when done.                 |

### `useMutation(run, options?)`

Returns `{ run, status, pending, result, error, reset }`. After a successful `run` it invalidates `invalidates` (queries, or `[query, params]` pairs), emits each event in `emits` with `{ result }`, then calls `onSuccess`. A failure result or a thrown error sets `status: "error"` and calls `onError`; thrown errors are reported. Only the latest call updates the state.

### Other exports

| Export                                                                                               | Purpose                                                                                                                     |
| :--------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| `useDataClient()`                                                                                    | The cache of the nearest `DataProvider`, or a shared browser cache when the module is not installed.                        |
| `usePrefetch()`, `useInvalidate()`                                                                   | Load ahead or invalidate from event handlers.                                                                               |
| `createDataClient(options?)`                                                                         | A cache outside React (`fetch`, `prefetch`, `get`, `set`, `invalidate`, `isStale`, `subscribe`, `refreshStale`, `dispose`). |
| `configureData({ prefetch })`                                                                        | Queries whose `route` is matched on link intent. Returns a restore function.                                                |
| `matchRoute(route, pathname)`                                                                        | The route matcher used for prefetch.                                                                                        |
| `dataModule`, `DataProvider`, `DataPrefetch`, `QUERY_STATUS`, `DEFAULT_STALE_MS`, `DEFAULT_CACHE_MS` | Building blocks and constants.                                                                                              |

## 6. Behaviour details

- **Keys:** `name` plus params serialized with sorted keys; `undefined` values are ignored.
- **Errors:** an error entry counts as stale, so the next reader, focus or reconnect tries again.
- **Replacing requests:** `invalidate`, `refresh()` and `set` replace a running request; its signal aborts and its result is ignored.
- **Server rendering:** hooks read `idle` (or `initial`) on the server and never load there. Do not call the client on the server; pass server data with `initial`.
- **Cache lifetime:** each `DataProvider` (each installed `dataModule`) has its own cache and clears it on unmount.

## 7. Theming

Nothing to theme; the module renders nothing.

## 8. Recipes and gotchas

**Optimistic toggle:**

```ts
const toggle = useMutation((next: boolean) => api.setWatched(id, next), {
  invalidates: [[movieQuery, { id }]],
});
const client = useDataClient();
const onClick = () => {
  client.set(
    movieQuery,
    { id },
    (movie) => movie && { ...movie, watched: !movie.watched },
  );
  void toggle.run(!movie.data?.watched);
};
```

**Reload after a server action:** emit the query's event when the action finishes, for example `globalEvents.emit("MOVIE_UPDATED")`, or list the query in `useMutation`'s `invalidates`.

- A success result is unwrapped by its `success: true` and `data` fields; do not return plain objects shaped like that by accident.
- Keep `staleMs` short for data other people change, long for data only the user changes.

## 9. File map

| File           | Responsibility                                                              |
| :------------- | :-------------------------------------------------------------------------- |
| `index.ts`     | Public exports.                                                             |
| `module.tsx`   | `dataModule` and the `CoreModules` augmentation.                            |
| `types.ts`     | Public types.                                                               |
| `constants.ts` | Statuses and defaults.                                                      |
| `define.ts`    | `defineQuery`.                                                              |
| `keys.ts`      | Stable keys and route matching.                                             |
| `client.ts`    | The cache: shared requests, staleness, retries, refresh, events, cleanup.   |
| `context.tsx`  | `DataContext`, `DataProvider`, the shared browser cache.                    |
| `hooks.ts`     | `useQuery`, `useMutation`, `useDataClient`, `usePrefetch`, `useInvalidate`. |
| `settings.ts`  | `configureData`.                                                            |
| `overlay.tsx`  | `DataPrefetch`: link intent to query prefetch.                              |

## 10. Dependencies

- **Uses:** `navigation` through its barrel (`useNavigationIntent`), `globalEvents`, `isFailure`, `report`.
- **Used by:** nothing in the framework; pages and features call it.
