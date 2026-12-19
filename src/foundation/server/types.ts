import type { ErrorResult, Result } from "@/foundation/result";

export interface ServerIssue {
  readonly message: string;
  readonly path: readonly (string | number)[];
}

export interface StandardSchema<I = unknown, O = I> {
  readonly "~standard": {
    readonly types?: { readonly input: I; readonly output: O };
    readonly validate: (
      value: unknown,
    ) => StandardOutcome<O> | Promise<StandardOutcome<O>>;
    readonly vendor: string;
    readonly version: 1;
  };
}

export type StandardOutcome<O> =
  | { readonly issues?: undefined; readonly value: O }
  | {
      readonly issues: readonly {
        readonly message: string;
        readonly path?: readonly (
          PropertyKey | { readonly key: PropertyKey }
        )[];
      }[];
    };

export interface SafeParseSchema<O> {
  safeParse: (value: unknown) =>
    | { readonly data: O; readonly success: true }
    | {
        readonly error?: {
          readonly issues?: readonly {
            readonly message?: string;
            readonly path?: readonly PropertyKey[];
          }[];
          readonly message?: string;
        };
        readonly success: false;
      };
}

export type ParseFunction<I, O> = (
  value: I,
) => O | Result<O, string> | Promise<O | Result<O, string>>;

export type Schema<I = unknown, O = unknown> =
  StandardSchema<I, O> | SafeParseSchema<O> | ParseFunction<I, O>;

export type AnySchema =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a schema's own input and output types are read back with SchemaInput and SchemaOutput
  | StandardSchema<any, any>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a schema's own output type is read back with SchemaOutput
  | SafeParseSchema<any>
  | ((value: never) => unknown);

type ParsedOutput<R> =
  Awaited<R> extends infer A
    ? A extends { readonly success: false }
      ? never
      : A extends { readonly success: true; readonly data: infer D }
        ? D
        : A
    : never;

export type SchemaOutput<S> =
  S extends StandardSchema<unknown, infer O>
    ? O
    : S extends SafeParseSchema<infer O>
      ? O
      : S extends (value: never) => infer R
        ? ParsedOutput<R>
        : never;

export type SchemaInput<S> =
  S extends StandardSchema<infer I, unknown>
    ? I
    : S extends SafeParseSchema<infer O>
      ? O
      : S extends (value: infer I) => unknown
        ? I
        : never;

export type ServerResult<T> = Result<T, string> & {
  readonly issues?: readonly ServerIssue[];
};

export type ServerFailureResult = ErrorResult<string> & {
  readonly code: string;
  readonly issues?: readonly ServerIssue[];
};

export type Unwrapped<T> = T extends {
  readonly success: true;
  readonly data: infer D;
}
  ? D
  : Exclude<T, { readonly success: false } | Response>;

export type ServerKind = "action" | "route";

export interface ServerResponseInit {
  readonly headers: Headers;
  status: number | null;
}

export interface ServerCall {
  readonly kind: ServerKind;
  readonly name: string;
  readonly request: Request | null;
  readonly response: ServerResponseInit;
}

export type StepOutcome = ServerResult<unknown> | Response;

export type StepNext<A extends object> = {} extends A
  ? (added?: A) => Promise<StepOutcome>
  : (added: A) => Promise<StepOutcome>;

export interface StepArgs<C extends object, A extends object> {
  readonly call: ServerCall;
  readonly context: C;
  readonly next: StepNext<A>;
}

export type Step<C extends object = object, A extends object = object> = (
  args: StepArgs<C, A>,
) => StepOutcome | Promise<StepOutcome>;

export interface HandlerArgs<C extends object, I> {
  readonly call: ServerCall;
  readonly context: C;
  readonly input: I;
}

export type HandlerOutput<T> =
  T | Result<T, string> | Promise<T | Result<T, string>>;

export type ServerAction<I, T> = [I] extends [undefined]
  ? (input?: I) => Promise<ServerResult<T>>
  : (input: I) => Promise<ServerResult<T>>;

export interface RouteSchemas {
  readonly body?: AnySchema;
  readonly params?: AnySchema;
  readonly query?: AnySchema;
}

type OutputOr<S> = [S] extends [undefined] ? undefined : SchemaOutput<S>;

export interface RouteInput<R extends RouteSchemas> {
  readonly body: OutputOr<R["body"]>;
  readonly params: OutputOr<R["params"]>;
  readonly query: OutputOr<R["query"]>;
}

export interface RouteHandlerArgs<
  C extends object,
  R extends RouteSchemas,
> extends HandlerArgs<C, RouteInput<R>> {
  readonly request: Request;
}

export interface RouteContext {
  readonly params?:
    | Promise<Record<string, string | string[] | undefined>>
    | Record<string, string | string[] | undefined>;
}

export type RouteHandler = (
  request: Request,
  context?: RouteContext,
) => Promise<Response>;

export interface ServerMessages {
  readonly badRequest: string;
  readonly conflict: string;
  readonly failed: string;
  readonly forbidden: string;
  readonly notFound: string;
  readonly rateLimited: string;
  readonly unauthorized: string;
}

export interface ServerOptions {
  readonly messages?: Partial<ServerMessages>;
  readonly name?: string;
  readonly onError?: (error: unknown, call: ServerCall) => void;
  readonly rethrow?: (error: unknown) => boolean;
}

export interface ServerSettings {
  readonly messages: ServerMessages;
  readonly name: string;
  readonly onError: ((error: unknown, call: ServerCall) => void) | null;
  readonly rethrow: (error: unknown) => boolean;
}

export interface ServerBuilder<C extends object> {
  readonly action: {
    <T>(
      handler: (args: HandlerArgs<C, undefined>) => HandlerOutput<T>,
    ): ServerAction<undefined, Unwrapped<T>>;
    <S extends AnySchema, T>(
      schema: S,
      handler: (args: HandlerArgs<C, SchemaOutput<S>>) => HandlerOutput<T>,
    ): ServerAction<SchemaInput<S>, Unwrapped<T>>;
  };
  readonly named: (name: string) => ServerBuilder<C>;
  readonly route: {
    <T>(
      handler: (
        args: RouteHandlerArgs<C, RouteSchemas>,
      ) => HandlerOutput<T | Response>,
    ): RouteHandler;
    <R extends RouteSchemas, T>(
      schemas: R,
      handler: (args: RouteHandlerArgs<C, R>) => HandlerOutput<T | Response>,
    ): RouteHandler;
  };
  readonly settings: ServerSettings;
  readonly use: <A extends object>(step: Step<C, A>) => ServerBuilder<C & A>;
}

export interface RateLimitHit {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly resetAt: number;
}

export interface RateLimitStore {
  hit(
    key: string,
    limit: number,
    windowMs: number,
  ): RateLimitHit | Promise<RateLimitHit>;
}
