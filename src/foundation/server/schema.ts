import { isResult } from "@/foundation/result";

import type {
  AnySchema,
  SafeParseSchema,
  SchemaOutput,
  ServerIssue,
  StandardSchema,
} from "./types";

export type Validated<O> =
  | { readonly ok: true; readonly value: O }
  | {
      readonly issues: readonly ServerIssue[];
      readonly message: string | null;
      readonly ok: false;
    };

function isStandard(schema: AnySchema): schema is StandardSchema {
  return (
    typeof schema === "object" &&
    schema !== null &&
    "~standard" in schema &&
    typeof schema["~standard"]?.validate === "function"
  );
}

function isSafeParse(schema: AnySchema): schema is SafeParseSchema<unknown> {
  return (
    typeof schema === "object" &&
    schema !== null &&
    typeof (schema as SafeParseSchema<unknown>).safeParse === "function"
  );
}

function segment(part: unknown): string | number {
  const key =
    typeof part === "object" && part !== null && "key" in part
      ? part.key
      : part;
  return typeof key === "number" ? key : String(key);
}

function issuesOf(
  raw: readonly { message?: string; path?: readonly unknown[] }[] | undefined,
): ServerIssue[] {
  return (raw ?? []).map((issue) => ({
    message: issue.message ?? "",
    path: (issue.path ?? []).map(segment),
  }));
}

function rejected(
  issues: ServerIssue[],
  message?: string | null,
): Validated<never> {
  return {
    issues,
    message: message ?? issues.find((issue) => issue.message)?.message ?? null,
    ok: false,
  };
}

export async function validate<S extends AnySchema>(
  schema: S,
  value: unknown,
): Promise<Validated<SchemaOutput<S>>> {
  type O = SchemaOutput<S>;
  if (isStandard(schema)) {
    const outcome = await schema["~standard"].validate(value);
    return outcome.issues
      ? rejected(issuesOf(outcome.issues))
      : { ok: true, value: outcome.value as O };
  }
  if (isSafeParse(schema)) {
    const outcome = schema.safeParse(value);
    return outcome.success
      ? { ok: true, value: outcome.data as O }
      : rejected(
          issuesOf(outcome.error?.issues),
          outcome.error?.issues?.[0]?.message ?? outcome.error?.message,
        );
  }
  const parsed = await (schema as (input: unknown) => unknown)(value);
  if (isResult(parsed)) {
    return parsed.success
      ? { ok: true, value: parsed.data as O }
      : rejected(
          issuesOf((parsed as { issues?: ServerIssue[] }).issues),
          typeof parsed.error === "string" ? parsed.error : null,
        );
  }
  return { ok: true, value: parsed as O };
}
