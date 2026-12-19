import { isResult, ok } from "@/foundation/result";

import { codeOfStatus, DEFAULT_SERVER_MESSAGES, SERVER_CODE } from "./codes";
import { failure, isFrameworkSignal, messageFor, toFailure } from "./failure";
import { runSteps } from "./pipeline";
import { readBody, readParams, readQuery, respond } from "./request";
import { validate } from "./schema";
import type {
  AnySchema,
  HandlerArgs,
  HandlerOutput,
  RouteContext,
  RouteHandlerArgs,
  RouteSchemas,
  ServerBuilder,
  ServerCall,
  ServerKind,
  ServerOptions,
  ServerResult,
  ServerSettings,
  Step,
  StepOutcome,
} from "./types";

const ROUTE_PARTS = ["params", "query", "body"] as const;
type AnyHandler = (args: never) => HandlerOutput<unknown>;

function settingsOf(options: ServerOptions): ServerSettings {
  return Object.freeze({
    messages: Object.freeze({
      ...DEFAULT_SERVER_MESSAGES,
      ...options.messages,
    }),
    name: options.name ?? "Server",
    onError: options.onError ?? null,
    rethrow: options.rethrow ?? isFrameworkSignal,
  });
}

function callOf(
  kind: ServerKind,
  name: string,
  request: Request | null,
): ServerCall {
  return {
    kind,
    name,
    request,
    response: { headers: new Headers(), status: null },
  };
}

function normalize(output: unknown): StepOutcome {
  if (output instanceof Response) return output;
  if (isResult(output)) return output as ServerResult<unknown>;
  return ok(output);
}

function rejection(
  settings: ServerSettings,
  validated: {
    issues: readonly { message: string; path: readonly (string | number)[] }[];
    message: string | null;
  },
) {
  return failure(
    SERVER_CODE.VALIDATION_ERROR,
    messageFor(settings, SERVER_CODE.VALIDATION_ERROR, validated.message),
    validated.issues,
  );
}

function asActionResult(outcome: StepOutcome): ServerResult<unknown> {
  if (!(outcome instanceof Response)) return outcome;
  const code = codeOfStatus(outcome.status);
  return outcome.ok ? ok(null) : failure(code, outcome.statusText || code);
}

function build<C extends object>(
  settings: ServerSettings,
  steps: readonly Step[],
): ServerBuilder<C> {
  const run = async (
    call: ServerCall,
    last: (context: object) => Promise<StepOutcome>,
  ): Promise<StepOutcome> => {
    try {
      return await runSteps(steps, call, {}, last);
    } catch (error) {
      if (settings.rethrow(error)) throw error;
      return toFailure(error, settings, call);
    }
  };

  function action(first: AnySchema | AnyHandler, second?: AnyHandler) {
    const schema = second ? (first as AnySchema) : null;
    const handler = (second ?? first) as (
      args: HandlerArgs<object, unknown>,
    ) => HandlerOutput<unknown>;
    return async (input?: unknown) => {
      const call = callOf("action", settings.name, null);
      const outcome = await run(call, async (context) => {
        let value: unknown = undefined;
        if (schema) {
          const validated = await validate(schema, input);
          if (!validated.ok) return rejection(settings, validated);
          value = validated.value;
        }
        return normalize(await handler({ call, context, input: value }));
      });
      return asActionResult(outcome);
    };
  }

  function route(first: RouteSchemas | AnyHandler, second?: AnyHandler) {
    const schemas = second ? (first as RouteSchemas) : {};
    const handler = (second ?? first) as (
      args: RouteHandlerArgs<object, RouteSchemas>,
    ) => HandlerOutput<unknown>;
    return async (request: Request, routeContext?: RouteContext) => {
      const call = callOf("route", settings.name, request);
      const outcome = await run(call, async (context) => {
        const input: Record<string, unknown> = {};
        for (const part of ROUTE_PARTS) {
          const schema = schemas[part];
          if (!schema) continue;
          const raw =
            part === "query"
              ? readQuery(request)
              : part === "params"
                ? await readParams(routeContext)
                : await readBody(request);
          const validated = await validate(schema, raw);
          if (!validated.ok) return rejection(settings, validated);
          input[part] = validated.value;
        }
        return normalize(
          await handler({
            call,
            context,
            input: input as never,
            request,
          }),
        );
      });
      return respond(outcome, call);
    };
  }

  return Object.freeze({
    action,
    named: (name: string) =>
      build<C>(Object.freeze({ ...settings, name }), steps),
    route,
    settings,
    use: <A extends object>(step: Step<C, A>) =>
      build<C & A>(settings, [...steps, step as unknown as Step]),
  });
}

export function createServer(
  options: ServerOptions = {},
): ServerBuilder<object> {
  return build<object>(settingsOf(options), []);
}
