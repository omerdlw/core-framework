import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { err, ok } from "../../src/foundation/result/index.ts";
import type { StandardSchema } from "../../src/foundation/server/index.ts";
import {
  allow,
  cacheControl,
  clientAddress,
  createServer,
  defineStep,
  fail,
  fetchResult,
  memoryRateStore,
  optionalAuth,
  provide,
  rateLimit,
  requireAuth,
  requireSecret,
  sameOrigin,
  ServerFailure,
  statusOf,
  validate,
} from "../../src/foundation/server/index.ts";
import { setReportSink, UserError } from "../../src/foundation/utils/index.ts";
import { createDataClient } from "../../src/modules/data/client.ts";
import { defineQuery } from "../../src/modules/data/define.ts";

function standard<O>(
  check: (value: unknown) => O | string,
): StandardSchema<unknown, O> {
  return {
    "~standard": {
      validate: (value) => {
        const outcome = check(value);
        return typeof outcome === "string"
          ? { issues: [{ message: outcome, path: [{ key: "name" }] }] }
          : { value: outcome };
      },
      vendor: "test",
      version: 1,
    },
  };
}

const nameSchema = standard((value) => {
  const name = (value as { name?: unknown } | null)?.name;
  return typeof name === "string" && name.length > 0
    ? { name: name.trim() }
    : "Name is required";
});

function quiet() {
  const reports: unknown[][] = [];
  const restore = setReportSink((...args: unknown[]) => reports.push(args));
  return { reports, restore };
}

async function json(response: Response) {
  return { body: await response.json(), status: response.status };
}

describe("server actions", () => {
  const server = createServer();

  test("plain values are wrapped and results pass through", async () => {
    const hello = server.action(() => "hi");
    assert.deepEqual(await hello(), { data: "hi", success: true });
    const missing = server.action(() => fail.notFound("No such movie"));
    assert.deepEqual(await missing(), {
      code: "NOT_FOUND",
      error: "No such movie",
      success: false,
    });
    const plain = server.action(() => err("Already in the list"));
    assert.deepEqual(await plain(), {
      error: "Already in the list",
      success: false,
    });
  });

  test("input is validated by standard schemas, safeParse or functions", async () => {
    const greet = server.action(nameSchema, ({ input }) => `hi ${input.name}`);
    assert.deepEqual(await greet({ name: " Ömer " }), {
      data: "hi Ömer",
      success: true,
    });
    assert.deepEqual(await greet({ name: "" }), {
      code: "VALIDATION_ERROR",
      error: "Name is required",
      issues: [{ message: "Name is required", path: ["name"] }],
      success: false,
    });

    const zodLike = {
      safeParse: (value: unknown) =>
        typeof value === "number"
          ? { data: value * 2, success: true as const }
          : {
              error: { issues: [{ message: "Expected a number", path: [] }] },
              success: false as const,
            },
    };
    const double = server.action(zodLike, ({ input }) => input);
    assert.equal((await double(2)).data, 4);
    assert.equal((await double("x" as never)).error, "Expected a number");

    const positive = server.action(
      (value: number) => (value > 0 ? ok(value) : err("Must be positive")),
      ({ input }) => input,
    );
    assert.equal((await positive(3)).data, 3);
    assert.equal((await positive(-1)).error, "Must be positive");
    assert.equal(
      (
        await server.action(
          (value: unknown) => String(value),
          ({ input }) => input,
        )(5)
      ).data,
      "5",
    );
  });

  test("thrown failures keep their code; unknown errors are reported", async () => {
    const { reports, restore } = quiet();
    try {
      const denied = server.action(() => {
        throw new ServerFailure("FORBIDDEN");
      });
      assert.deepEqual(await denied(), {
        code: "FORBIDDEN",
        error: "You don't have permission to do that",
        success: false,
      });
      const user = server.action(() => {
        throw new UserError("Taken", 409);
      });
      assert.deepEqual(await user(), {
        code: "CONFLICT",
        error: "Taken",
        success: false,
      });
      const broken = server.named("Save list").action(() => {
        throw new Error("db down");
      });
      const result = await broken();
      assert.equal(result.error, "Something went wrong. Please try again");
      assert.equal((result as { code?: string }).code, "FAILED");
      assert.equal(reports[0]?.[0], "Save list");
    } finally {
      restore();
    }
  });

  test("Next.js redirects and not-found signals are rethrown", async () => {
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/login;307;",
    });
    const moving = server.action(() => {
      throw redirect;
    });
    await assert.rejects(moving(), (error) => error === redirect);
  });

  test("custom messages and onError replace the defaults", async () => {
    const seen: unknown[] = [];
    const turkish = createServer({
      messages: { failed: "Bir şeyler ters gitti", unauthorized: "Giriş yap" },
      onError: (error) => seen.push(error),
    });
    const locked = turkish.use(requireAuth(() => null)).action(() => "never");
    assert.equal((await locked()).error, "Giriş yap");
    const broken = turkish.action(() => {
      throw new Error("x");
    });
    assert.equal((await broken()).error, "Bir şeyler ters gitti");
    assert.equal(seen.length, 1);
  });
});

describe("server steps", () => {
  test("steps run in order around the handler and add to the context", async () => {
    const order: string[] = [];
    const server = createServer()
      .use(
        defineStep(async ({ next }) => {
          order.push("outer in");
          const outcome = await next();
          order.push("outer out");
          return outcome;
        }),
      )
      .use(provide(() => ({ db: "db" })))
      .use(optionalAuth(() => ({ id: "u1" })));
    const read = server.action(({ context }) => {
      order.push("handler");
      return `${context.db}:${context.user?.id}`;
    });
    assert.equal((await read()).data, "db:u1");
    assert.deepEqual(order, ["outer in", "handler", "outer out"]);
  });

  test("auth and permission steps stop the call", async () => {
    const signedIn = createServer().use(
      requireAuth(() => ({ id: "u1", role: "member" })),
    );
    const admin = signedIn.use(
      allow(({ context }) => context.user.role === "admin", "Admins only"),
    );
    assert.equal(
      (await signedIn.action(({ context }) => context.user.id)()).data,
      "u1",
    );
    assert.deepEqual(await admin.action(() => "secret")(), {
      code: "FORBIDDEN",
      error: "Admins only",
      success: false,
    });
    const anonymous = createServer().use(requireAuth(() => undefined));
    assert.equal(
      ((await anonymous.action(() => 1)()) as { code?: string }).code,
      "UNAUTHORIZED",
    );
  });

  test("a step that calls next twice fails safely", async () => {
    const { restore } = quiet();
    try {
      const twice = createServer().use(
        defineStep(async ({ next }) => {
          await next();
          return next();
        }),
      );
      assert.equal(
        ((await twice.action(() => 1)()) as { code?: string }).code,
        "FAILED",
      );
    } finally {
      restore();
    }
  });

  test("rate limits count per key and window", async () => {
    let time = 0;
    const now = () => time;
    const store = memoryRateStore({ now });
    const limited = createServer().use(
      rateLimit({ key: () => "u1", limit: 2, now, store, windowMs: 1_000 }),
    );
    const act = limited.action(() => "done");
    assert.equal((await act()).success, true);
    assert.equal((await act()).success, true);
    const blocked = await act();
    assert.equal((blocked as { code?: string }).code, "RATE_LIMITED");
    time = 1_000;
    assert.equal((await act()).success, true);

    const route = limited.route(() => "ok");
    const request = () => new Request("https://app.test/api");
    await route(request());
    await route(request());
    const response = await route(request());
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("retry-after"), "1");
    assert.equal(response.headers.get("ratelimit-limit"), "2");
  });

  test("the client address comes from proxy headers", () => {
    const request = new Request("https://app.test", {
      headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" },
    });
    assert.equal(clientAddress(request), "1.2.3.4");
    assert.equal(clientAddress(null), null);
  });
});

describe("server routes", () => {
  const server = createServer();

  test("query and params are read and validated", async () => {
    const show = server.route(
      {
        params: (value: { id?: unknown }) =>
          typeof value.id === "string"
            ? { id: Number(value.id) }
            : err("Bad id"),
        query: (value: { tab?: unknown }) => ({
          tab: typeof value.tab === "string" ? value.tab : "info",
        }),
      },
      ({ input }) => ({ id: input.params.id, tab: input.query.tab }),
    );
    const response = await show(
      new Request("https://app.test/movie/7?tab=cast"),
      { params: Promise.resolve({ id: "7" }) },
    );
    assert.deepEqual(await json(response), {
      body: { data: { id: 7, tab: "cast" }, success: true },
      status: 200,
    });
    const bad = await show(new Request("https://app.test/movie"), {
      params: {},
    });
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).code, "VALIDATION_ERROR");
  });

  test("JSON and form bodies are parsed; broken JSON is a bad request", async () => {
    const save = server.route(
      { body: nameSchema },
      ({ input }) => input.body.name,
    );
    const post = (body: BodyInit, type: string) =>
      save(
        new Request("https://app.test/api", {
          body,
          headers: { "content-type": type },
          method: "POST",
        }),
      );
    assert.equal(
      (
        await (
          await post(JSON.stringify({ name: "A" }), "application/json")
        ).json()
      ).data,
      "A",
    );
    assert.equal(
      (await (await post("name=B", "application/x-www-form-urlencoded")).json())
        .data,
      "B",
    );
    const broken = await post("{", "application/json");
    assert.equal(broken.status, 400);
    assert.equal((await broken.json()).code, "BAD_REQUEST");
  });

  test("responses pass through with step headers; void becomes null data", async () => {
    const cached = server.use(
      cacheControl({ maxAge: 60, staleWhileRevalidate: 300 }),
    );
    const raw = cached.route(() => new Response("hi", { status: 201 }));
    const response = await raw(new Request("https://app.test"));
    assert.equal(response.status, 201);
    assert.equal(await response.text(), "hi");
    assert.equal(
      response.headers.get("cache-control"),
      "public, max-age=60, stale-while-revalidate=300",
    );
    const empty = await cached.route(() => undefined)(
      new Request("https://app.test"),
    );
    assert.deepEqual(await empty.json(), { data: null, success: true });
    const failed = await cached.route(() => fail.notFound())(
      new Request("https://app.test"),
    );
    assert.equal(failed.status, 404);
    assert.equal(failed.headers.get("cache-control"), null);
  });

  test("sameOrigin blocks cross-site writes and requireSecret guards cron routes", async () => {
    const guarded = server.use(sameOrigin()).route(() => "ok");
    const from = (origin: string, method = "POST") =>
      guarded(
        new Request("https://app.test/api", { headers: { origin }, method }),
      );
    assert.equal((await from("https://app.test")).status, 200);
    assert.equal((await from("https://evil.test")).status, 403);
    assert.equal((await from("https://evil.test", "GET")).status, 200);

    const cron = server
      .use(requireSecret({ secret: () => "s3cret" }))
      .route(() => "ran");
    const call = (authorization?: string) =>
      cron(
        new Request("https://app.test/cron", {
          headers: authorization ? { authorization } : {},
        }),
      );
    assert.equal((await call("Bearer s3cret")).status, 200);
    assert.equal((await call("Bearer nope")).status, 401);
    assert.equal((await call()).status, 401);
  });

  test("status codes follow failure codes", () => {
    assert.equal(statusOf("UNAUTHORIZED"), 401);
    assert.equal(statusOf("FAILED"), 500);
    assert.equal(statusOf(undefined), 400);
  });
});

describe("validate", () => {
  test("async standard schemas and plain functions both work", async () => {
    const asyncSchema: StandardSchema<unknown, number> = {
      "~standard": {
        validate: async (value) =>
          typeof value === "number"
            ? { value }
            : { issues: [{ message: "No" }] },
        vendor: "test",
        version: 1,
      },
    };
    assert.deepEqual(await validate(asyncSchema, 1), { ok: true, value: 1 });
    assert.deepEqual(await validate(asyncSchema, "x"), {
      issues: [{ message: "No", path: [] }],
      message: "No",
      ok: false,
    });
  });
});

describe("fetchResult", () => {
  async function withFetch(
    impl: typeof fetch,
    run: () => Promise<void>,
  ): Promise<void> {
    const original = globalThis.fetch;
    globalThis.fetch = impl;
    try {
      await run();
    } finally {
      globalThis.fetch = original;
    }
  }

  test("reads results from routes and turns other answers into results", async () => {
    const route = createServer().route(() => fail.notFound());
    await withFetch(
      (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : input.toString();
        if (url.endsWith("/route"))
          return route(new Request("https://app.test"));
        if (url.endsWith("/plain"))
          return Promise.resolve(Response.json({ a: 1 }));
        if (url.endsWith("/down"))
          return Promise.reject(new TypeError("fetch failed"));
        return Promise.resolve(new Response("nope", { status: 401 }));
      },
      async () => {
        assert.deepEqual(await fetchResult("/route"), {
          code: "NOT_FOUND",
          error: "We couldn't find what you were looking for",
          success: false,
        });
        assert.deepEqual(await fetchResult("/plain"), {
          data: { a: 1 },
          success: true,
        });
        assert.equal((await fetchResult("/down")).error !== undefined, true);
        assert.equal(
          ((await fetchResult("/other")) as { code?: string }).code,
          "UNAUTHORIZED",
        );
      },
    );
  });

  test("the data layer reads server action results directly", async () => {
    const getMovie = createServer().action(
      standard((value) =>
        typeof (value as { id?: unknown }).id === "string"
          ? (value as { id: string })
          : "Bad id",
      ),
      ({ input }) =>
        input.id === "404" ? fail.notFound() : { id: input.id, title: "Heat" },
    );
    const movieQuery = defineQuery<
      { id: string },
      Awaited<ReturnType<typeof getMovie>>
    >({
      load: (params) => getMovie(params),
      name: "movie",
    });
    const client = createDataClient();
    const found = await client.fetch(movieQuery, { id: "7" });
    assert.deepEqual(found.data, { id: "7", title: "Heat" });
    const missing = await client.fetch(movieQuery, { id: "404" });
    assert.equal(missing.status, "error");
    assert.equal(missing.error, "We couldn't find what you were looking for");
    client.dispose();
  });
});
