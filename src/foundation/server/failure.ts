import { report, UserError } from "@/foundation/utils";

import {
  codeOfStatus,
  DEFAULT_SERVER_MESSAGES,
  MESSAGE_BY_CODE,
  SERVER_CODE,
} from "./codes";
import type {
  ServerCall,
  ServerFailureResult,
  ServerIssue,
  ServerMessages,
  ServerSettings,
} from "./types";

export class ServerFailure extends Error {
  readonly code: string;
  readonly issues: readonly ServerIssue[] | undefined;

  constructor(code: string, message?: string, issues?: readonly ServerIssue[]) {
    super(message ?? "");
    this.name = "ServerFailure";
    this.code = code;
    this.issues = issues;
  }
}

export function failure(
  code: string,
  message: string,
  issues?: readonly ServerIssue[],
): ServerFailureResult {
  return Object.freeze({
    code,
    error: message,
    success: false as const,
    ...(issues && issues.length > 0 ? { issues } : {}),
  });
}

const failWith =
  (code: string, key: keyof ServerMessages) =>
  (message: string = DEFAULT_SERVER_MESSAGES[key]): ServerFailureResult =>
    failure(code, message);

export const fail = Object.freeze({
  badRequest: failWith(SERVER_CODE.BAD_REQUEST, "badRequest"),
  conflict: failWith(SERVER_CODE.CONFLICT, "conflict"),
  forbidden: failWith(SERVER_CODE.FORBIDDEN, "forbidden"),
  notFound: failWith(SERVER_CODE.NOT_FOUND, "notFound"),
  rateLimited: failWith(SERVER_CODE.RATE_LIMITED, "rateLimited"),
  unauthorized: failWith(SERVER_CODE.UNAUTHORIZED, "unauthorized"),
  with: failure,
});

export function messageFor(
  settings: ServerSettings,
  code: string,
  message?: string | null,
): string {
  if (message) return message;
  return settings.messages[MESSAGE_BY_CODE[code] ?? "failed"];
}

export function isFrameworkSignal(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_") || digest === "DYNAMIC_SERVER_USAGE")
  );
}

export function toFailure(
  error: unknown,
  settings: ServerSettings,
  call: ServerCall,
): ServerFailureResult {
  if (error instanceof ServerFailure) {
    return failure(
      error.code,
      messageFor(settings, error.code, error.message),
      error.issues,
    );
  }
  if (error instanceof UserError) {
    const code = codeOfStatus(error.status);
    return failure(code, messageFor(settings, code, error.message));
  }
  if (settings.onError) settings.onError(error, call);
  else report(call.name, error);
  return failure(SERVER_CODE.FAILED, settings.messages.failed);
}
