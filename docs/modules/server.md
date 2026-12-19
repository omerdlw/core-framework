# Server

> **Read this first if you need to:** write server actions or route handlers that validate input, check who is calling, limit how often, and always answer with a `Result`, in a way you can extend with your own steps.

`@omerdlw/base-framework/server` builds server code from small steps. You start from `createServer()`, add steps with `.use()` (each step can add values to the context or stop the call), then finish with `.action()` for a server action or `.route()` for a route handler. Every answer is a framework `Result`, so the client, `toast.fromResult` and the data layer read it the same way.

It uses only web standards (`Request`, `Response`, `Headers`, `fetch`), so it runs in Node, Next.js and Cloudflare Workers, and it does not depend on a schema library: any [Standard Schema](https://standardschema.dev) (zod, valibot, arktype), anything with `safeParse`, or a plain function works.

## 1. At a glance

| Item    | Value                                                                                                  |
| :------ | :----------------------------------------------------------------------------------------------------- |
| Import  | `@omerdlw/base-framework/server` (no `"use client"`; `fetchResult` is safe on the client)              |
| Layer   | foundation (framework-free, no React)                                                                  |
| Answers | `ok(data)` / `{ success: false, error, code, issues? }`; routes send it as JSON with a matching status |
| Tests   | `tests/foundation/server.test.ts`                                                                      |

## 2. Mental model

```
 createServer({ messages, onError })
   .use(sameOrigin())                      ┐
   .use(requireAuth(getUser))   → { user } │  steps run in order, each around the next
   .use(rateLimit({ store, limit: 30 }))   │  (onion: code before and after next())
   .use(provide(() => ({ db })))  → { db } ┘
   .action(schema, ({ input, context }) => …)          → (input) => Promise<Result>
   .route({ params, query, body }, ({ input }) => …)   → (request, { params }) => Promise<Response>
```

- A builder never changes: `.use()` returns a new one, so shared bases (`server`, `signedIn`, `limited`) can be exported and reused.
- The context type grows with each step, so `context.user` is typed after `requireAuth`.
- A step stops the call by throwing `ServerFailure(code)` or returning a failure result; codes map to HTTP statuses for routes.
- Thrown errors that are not failures are reported (or passed to `onError`) and answered with a general message, so details never reach the client. Next.js `redirect()` and `notFound()` are rethrown.

## 3. Quick start

```ts
// src/server/kit.ts
import {
  createServer,
  memoryRateStore,
  rateLimit,
  requireAuth,
  sameOrigin,
} from "@omerdlw/base-framework/server";

export const server = createServer({ name: "Guffin" }).use(sameOrigin());
export const signedIn = server.use(requireAuth(() => getUser()));
export const writes = signedIn.use(
  rateLimit({
    key: ({ context }) => context.user.id,
    limit: 60,
    store: memoryRateStore(),
  }),
);
```

```ts
// src/app/actions.ts
"use server";

import { z } from "zod";
import { fail } from "@omerdlw/base-framework/server";

export const addToList = writes
  .named("Add to list")
  .action(
    z.object({ listId: z.string(), movieId: z.number() }),
    async ({ input, context }) => {
      const list = await lists.find(input.listId);
      if (!list) return fail.notFound("That list is gone");
      return lists.add(list.id, input.movieId, context.user.id);
    },
  );
```

```ts
// src/app/api/movies/[id]/route.ts
export const GET = server
  .use(cacheControl({ maxAge: 60, staleWhileRevalidate: 600 }))
  .route({ params: z.object({ id: z.coerce.number() }) }, ({ input }) =>
    movies.get(input.params.id),
  );
```

## 4. Building blocks

| Export                                                                                                              | What it does                                                                                                                                                                           |
| :------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createServer(options?)`                                                                                            | A builder. `messages` replaces the default texts, `onError` receives unexpected errors, `rethrow` decides which errors pass through (default: Next.js signals), `name` labels reports. |
| `.use(step)`                                                                                                        | A new builder with the step added.                                                                                                                                                     |
| `.named(name)`                                                                                                      | A new builder whose reports use this name.                                                                                                                                             |
| `.action(handler)` / `.action(schema, handler)`                                                                     | A server action: `(input) => Promise<Result>`. The handler gets `{ input, context, call }`.                                                                                            |
| `.route(handler)` / `.route({ params, query, body }, handler)`                                                      | A route handler: `(request, { params }) => Promise<Response>`. The handler also gets `request`.                                                                                        |
| `fail.badRequest/unauthorized/forbidden/notFound/conflict/rateLimited(message?)`, `failure(code, message, issues?)` | Failure results to return.                                                                                                                                                             |
| `ServerFailure(code, message?, issues?)`                                                                            | The same, thrown from anywhere (a helper, a step).                                                                                                                                     |
| `validate(schema, value)`                                                                                           | The schema adapter on its own.                                                                                                                                                         |
| `fetchResult(url, init?)`                                                                                           | Client side of `route()`: fetches and always resolves to a `Result`.                                                                                                                   |
| `SERVER_CODE`, `STATUS_BY_CODE`, `statusOf`, `DEFAULT_SERVER_MESSAGES`                                              | Codes, statuses and texts.                                                                                                                                                             |

### Handler answers

| The handler returns / throws           | The caller gets                                                                  |
| :------------------------------------- | :------------------------------------------------------------------------------- |
| a value                                | `ok(value)` (routes: `200`, `undefined` becomes `data: null`)                    |
| `ok(...)` / `err(...)` / `fail.*()`    | that result (routes: status from its `code`, `400` without one)                  |
| a `Response` (routes)                  | that response, with headers set by steps added                                   |
| `throw new ServerFailure("NOT_FOUND")` | `{ code: "NOT_FOUND", error: <message for the code> }`                           |
| `throw new UserError("Taken", 409)`    | `{ code: "CONFLICT", error: "Taken" }`                                           |
| any other error                        | reported, `{ code: "FAILED", error: <general message> }`, status `500`           |
| invalid input                          | `{ code: "VALIDATION_ERROR", error, issues: [{ path, message }] }`, status `400` |

## 5. Steps

| Step                                                   | Adds / does                                                                                                             |
| :----------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| `provide(({ call, context }) => values)`               | Adds values to the context (a database handle, a locale, a tenant).                                                     |
| `requireAuth(resolve)`                                 | Adds `{ user }`; `UNAUTHORIZED` when `resolve` gives `null`/`undefined`.                                                |
| `optionalAuth(resolve)`                                | Adds `{ user }` or `{ user: null }`.                                                                                    |
| `allow(check, message?)`                               | `FORBIDDEN` unless `check({ call, context })` is true (roles, ownership).                                               |
| `rateLimit({ store, limit, windowMs?, key?, scope? })` | Counts calls per key (default: client address); `RATE_LIMITED`, plus `RateLimit-*` and `Retry-After` headers on routes. |
| `memoryRateStore()`                                    | An in-memory store for one process; use your own `RateLimitStore` (Redis, KV, D1) across instances.                     |
| `sameOrigin({ allowed? })`                             | Routes only: blocks writes whose `Origin` is another site.                                                              |
| `requireSecret({ secret, header?, scheme? })`          | `UNAUTHORIZED` unless the header carries the secret (`Bearer …`), compared in constant time; for cron routes.           |
| `cacheControl(options \| string)`                      | Routes only: sets `Cache-Control` on successful answers.                                                                |
| `defineStep(fn)`                                       | Write your own: `({ call, context, next }) => next(added?)`.                                                            |

```ts
const timed = defineStep(async ({ call, next }) => {
  const started = performance.now();
  const outcome = await next();
  call.response.headers.set(
    "server-timing",
    `app;dur=${performance.now() - started}`,
  );
  return outcome;
});
```

`call` holds `kind` (`"action"` or `"route"`), `name`, `request` (routes) and `response` (`headers` and `status` that routes send).

## 6. With the data layer

Server actions and `fetchResult` both answer with a `Result`, which `defineQuery` and `useMutation` already understand:

```ts
export const movieQuery = defineQuery<{ id: string }, MovieResult>({
  name: "movie",
  load: ({ id }) => getMovie({ id }),
});

export const timeQuery = defineQuery({
  name: "time",
  load: (_params: void, { signal }) =>
    fetchResult<{ time: string }>("/api/time", { signal }),
});

const add = useMutation(addToList, { invalidates: [listQuery] });
```

A failure becomes the query's or mutation's `error` (the user-facing message); success data is unwrapped.

## 7. Behaviour details

- **Bodies:** JSON (or no content type) is parsed as JSON, form posts become an object (repeated keys become arrays, files stay `File`). A body that cannot be parsed answers `BAD_REQUEST`.
- **Query:** search params become an object, repeated keys become arrays. **Params:** Next.js `params` may be a promise or an object.
- **Order:** steps run in the order added; input is validated after the steps, right before the handler.
- **Messages:** defaults are English; pass `messages` to translate. A message given to `fail.*`, `ServerFailure` or `UserError` wins.
- **Server only:** keep auth resolvers and secrets in server files (`"use server"`, `route.ts`, `import "server-only"` in your kit).

## 8. File map

| File          | Responsibility                                            |
| :------------ | :-------------------------------------------------------- |
| `index.ts`    | Public exports.                                           |
| `types.ts`    | Public types.                                             |
| `builder.ts`  | `createServer`, `.use`, `.named`, `.action`, `.route`.    |
| `pipeline.ts` | Runs steps around the handler.                            |
| `schema.ts`   | Standard Schema, `safeParse` and function adapters.       |
| `request.ts`  | Reading query, params and bodies; writing JSON responses. |
| `failure.ts`  | `ServerFailure`, `fail`, error mapping and reporting.     |
| `codes.ts`    | Codes, statuses and default messages.                     |
| `steps.ts`    | Built-in steps and the memory rate store.                 |
| `client.ts`   | `fetchResult`.                                            |
