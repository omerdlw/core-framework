import { statusOf } from "./codes";
import { ServerFailure } from "./failure";
import type { RouteContext, ServerCall, StepOutcome } from "./types";

const JSON_TYPE = /\bjson\b/i;
const FORM_TYPE = /multipart\/form-data|application\/x-www-form-urlencoded/i;

function collect(
  entries: Iterable<[string, FormDataEntryValue | string]>,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, value] of entries) {
    const current = values[key];
    if (current === undefined) values[key] = value;
    else if (Array.isArray(current)) current.push(value);
    else values[key] = [current, value];
  }
  return values;
}

export function readQuery(request: Request): Record<string, unknown> {
  return collect(new URL(request.url).searchParams.entries());
}

export async function readParams(
  context: RouteContext | undefined,
): Promise<Record<string, unknown>> {
  return { ...((await context?.params) ?? {}) };
}

export async function readBody(request: Request): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (FORM_TYPE.test(type)) {
      return collect((await request.formData()).entries());
    }
    const text = await request.text();
    if (text.length === 0) return undefined;
    if (JSON_TYPE.test(type) || !type) return JSON.parse(text) as unknown;
    return text;
  } catch {
    throw new ServerFailure("BAD_REQUEST");
  }
}

function merge(target: Headers, source: Headers): void {
  source.forEach((value, key) => {
    if (!target.has(key)) target.set(key, value);
  });
}

export function respond(outcome: StepOutcome, call: ServerCall): Response {
  if (outcome instanceof Response) {
    merge(outcome.headers, call.response.headers);
    return outcome;
  }
  const headers = new Headers(call.response.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  const status =
    call.response.status ??
    (outcome.success ? 200 : statusOf((outcome as { code?: string }).code));
  const body =
    outcome.success && outcome.data === undefined
      ? { ...outcome, data: null }
      : outcome;
  return new Response(JSON.stringify(body), { headers, status });
}
