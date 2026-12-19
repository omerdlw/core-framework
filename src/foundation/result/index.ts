import { report } from "@/foundation/utils/report";
import { toUserMessage, UserError } from "@/foundation/utils/user-message";

export interface SuccessResult<T> {
  readonly code?: string;
  readonly data: T;
  readonly error?: never;
  readonly success: true;
}

export interface ErrorResult<E = string> {
  readonly code?: string;
  readonly data?: never;
  readonly error: E;
  readonly success: false;
}

export type Result<T, E = string> = SuccessResult<T> | ErrorResult<E>;

const VALIDATION_ERROR_CODE = "VALIDATION_ERROR";
const INVALID_INPUT_MESSAGE = "Invalid input";
const VALIDATION_FAILED_MESSAGE = "Validation failed";

export function ok(): SuccessResult<void>;
export function ok<T>(data: T, code?: string): SuccessResult<T>;
export function ok<T>(data?: T, code?: string): SuccessResult<T | undefined> {
  return { data, success: true, ...(code ? { code } : {}) };
}

export function err<E = string>(error: E, code?: string): ErrorResult<E> {
  return { error, success: false, ...(code ? { code } : {}) };
}

export function isResult(value: unknown): value is Result<unknown, unknown> {
  if (typeof value !== "object" || value === null || !("success" in value)) {
    return false;
  }
  return value.success === true
    ? "data" in value
    : value.success === false && "error" in value;
}

export function isFailure(
  value: unknown,
): value is { readonly error: unknown; readonly success: false } {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { success?: unknown }).success === false
  );
}

export function isOk<T, E = string>(
  result: Result<T, E>,
): result is SuccessResult<T> {
  return result.success === true;
}

export function isErr<T, E = string>(
  result: Result<T, E>,
): result is ErrorResult<E> {
  return result.success === false;
}

export function unwrap<T, E = string>(result: Result<T, E>): T {
  if (result.success) return result.data;
  if (result.error instanceof Error) throw result.error;
  throw new Error(String(result.error));
}

export function unwrapOr<T, E = string>(result: Result<T, E>, fallback: T): T {
  return result.success ? result.data : fallback;
}

export function map<T, U, E = string>(
  result: Result<T, E>,
  fn: (data: T) => U,
): Result<U, E> {
  return result.success ? ok(fn(result.data), result.code) : result;
}

export function mapErr<T, E, F>(
  result: Result<T, E>,
  fn: (error: E) => F,
): Result<T, F> {
  return result.success ? result : err(fn(result.error), result.code);
}

export function match<T, E, R>(
  result: Result<T, E>,
  branches: { ok: (data: T) => R; err: (error: E) => R },
): R {
  return result.success ? branches.ok(result.data) : branches.err(result.error);
}

function mapCaught<E>(error: unknown, mapError?: (error: unknown) => E): E {
  if (!(error instanceof UserError)) report("Result", error);
  return mapError ? mapError(error) : (toUserMessage(error) as unknown as E);
}

export async function tryCatch<T, E = string>(
  promiseOrFn: Promise<T> | (() => Promise<T>),
  mapError?: (error: unknown) => E,
): Promise<Result<T, E>> {
  try {
    const data =
      typeof promiseOrFn === "function"
        ? await promiseOrFn()
        : await promiseOrFn;
    return ok(data);
  } catch (error) {
    return err(mapCaught(error, mapError));
  }
}

interface SafeActionSchema<TParsed> {
  safeParse: (input: unknown) =>
    | { data: TParsed; success: true }
    | {
        error?: {
          issues?: { message?: string }[];
          message?: string;
        };
        success: false;
      };
}

export interface SafeActionOptions<TArgs extends unknown[], E = string> {
  errorCode?: string;
  mapError?: (error: unknown) => E;
  schema?: SafeActionSchema<TArgs[0]>;
  validate?: (
    ...args: TArgs
  ) => Result<unknown, E> | string | boolean | null | undefined;
}

export function createSafeAction<TArgs extends unknown[], TOutput, E = string>(
  handler: (
    ...args: TArgs
  ) => Promise<Result<TOutput, E> | TOutput> | Result<TOutput, E> | TOutput,
  options: SafeActionOptions<TArgs, E> = {},
): (...args: TArgs) => Promise<Result<TOutput, E>> {
  const { errorCode, mapError, schema, validate } = options;

  const validationError = (message: string): ErrorResult<E> =>
    err(
      mapError ? mapError(message) : (message as unknown as E),
      errorCode ?? VALIDATION_ERROR_CODE,
    );

  const rejectionOf = (
    outcome: ReturnType<NonNullable<typeof validate>>,
  ): ErrorResult<E> | null => {
    if (isResult(outcome)) return isErr(outcome) ? outcome : null;
    if (outcome === false) return validationError(VALIDATION_FAILED_MESSAGE);
    if (typeof outcome === "string" && outcome.length > 0) {
      return validationError(outcome);
    }
    return null;
  };

  return async (...args: TArgs): Promise<Result<TOutput, E>> => {
    try {
      let effectiveArgs = args;

      if (schema) {
        const parsed = schema.safeParse(args[0]);
        if (!parsed.success) {
          return validationError(
            parsed.error?.issues?.[0]?.message ||
              parsed.error?.message ||
              INVALID_INPUT_MESSAGE,
          );
        }
        effectiveArgs = [parsed.data, ...args.slice(1)] as TArgs;
      }

      const rejection = validate
        ? rejectionOf(validate(...effectiveArgs))
        : null;
      if (rejection) return rejection;

      const output = await handler(...effectiveArgs);
      if (isResult(output)) return output;
      return ok(output as TOutput);
    } catch (error) {
      return err(mapCaught(error, mapError), errorCode);
    }
  };
}
