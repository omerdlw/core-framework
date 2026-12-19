import type { ServerMessages } from "./types";

export const SERVER_CODE = Object.freeze({
  BAD_REQUEST: "BAD_REQUEST",
  CONFLICT: "CONFLICT",
  FAILED: "FAILED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  RATE_LIMITED: "RATE_LIMITED",
  UNAUTHORIZED: "UNAUTHORIZED",
  VALIDATION_ERROR: "VALIDATION_ERROR",
} as const);

export type ServerCode = (typeof SERVER_CODE)[keyof typeof SERVER_CODE];

export const STATUS_BY_CODE: Readonly<Record<string, number>> = Object.freeze({
  [SERVER_CODE.BAD_REQUEST]: 400,
  [SERVER_CODE.CONFLICT]: 409,
  [SERVER_CODE.FAILED]: 500,
  [SERVER_CODE.FORBIDDEN]: 403,
  [SERVER_CODE.NOT_FOUND]: 404,
  [SERVER_CODE.RATE_LIMITED]: 429,
  [SERVER_CODE.UNAUTHORIZED]: 401,
  [SERVER_CODE.VALIDATION_ERROR]: 400,
});

const CODE_BY_STATUS: Readonly<Record<number, string>> = Object.freeze({
  400: SERVER_CODE.BAD_REQUEST,
  401: SERVER_CODE.UNAUTHORIZED,
  403: SERVER_CODE.FORBIDDEN,
  404: SERVER_CODE.NOT_FOUND,
  409: SERVER_CODE.CONFLICT,
  429: SERVER_CODE.RATE_LIMITED,
});

export const DEFAULT_SERVER_MESSAGES: ServerMessages = Object.freeze({
  badRequest: "Invalid input",
  conflict: "That changed in the meantime. Please try again",
  failed: "Something went wrong. Please try again",
  forbidden: "You don't have permission to do that",
  notFound: "We couldn't find what you were looking for",
  rateLimited: "Too many attempts. Please wait a moment and try again",
  unauthorized: "Please sign in to continue",
});

export const MESSAGE_BY_CODE: Readonly<Record<string, keyof ServerMessages>> =
  Object.freeze({
    [SERVER_CODE.BAD_REQUEST]: "badRequest",
    [SERVER_CODE.CONFLICT]: "conflict",
    [SERVER_CODE.FAILED]: "failed",
    [SERVER_CODE.FORBIDDEN]: "forbidden",
    [SERVER_CODE.NOT_FOUND]: "notFound",
    [SERVER_CODE.RATE_LIMITED]: "rateLimited",
    [SERVER_CODE.UNAUTHORIZED]: "unauthorized",
    [SERVER_CODE.VALIDATION_ERROR]: "badRequest",
  });

export function statusOf(code: string | undefined): number {
  return (code && STATUS_BY_CODE[code]) || 400;
}

export function codeOfStatus(status: number | undefined): string {
  if (status === undefined) return SERVER_CODE.FAILED;
  return (
    CODE_BY_STATUS[status] ??
    (status >= 500 ? SERVER_CODE.FAILED : SERVER_CODE.BAD_REQUEST)
  );
}
