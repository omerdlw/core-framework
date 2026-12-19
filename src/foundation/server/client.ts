import { err, isResult, ok } from "@/foundation/result";
import { USER_MESSAGES } from "@/foundation/utils";

import { codeOfStatus } from "./codes";
import type { ServerResult } from "./types";

export async function fetchResult<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<ServerResult<T>> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch (error) {
    if ((error as { name?: string } | null)?.name === "AbortError") throw error;
    return err(USER_MESSAGES.network, "NETWORK");
  }
  const text = await response.text();
  let body: unknown;
  try {
    body = text ? (JSON.parse(text) as unknown) : undefined;
  } catch {
    body = text;
  }
  if (isResult(body)) return body as ServerResult<T>;
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      typeof (body as { error?: unknown }).error === "string"
        ? (body as { error: string }).error
        : USER_MESSAGES.generic;
    return err(message, codeOfStatus(response.status));
  }
  return ok(body as T);
}
