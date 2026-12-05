import { getApiBaseUrl, normalizeBaseUrl } from "./config";

export type ApiErrorKind = "network" | "timeout" | "http" | "parse";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly url: string;
  readonly body: unknown;

  constructor(
    kind: ApiErrorKind,
    message: string,
    url: string,
    status: number | null = null,
    body: unknown = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.url = url;
    this.body = body;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Turns a FastAPI error body ({detail: string | ValidationError[]}) into one line. */
export function describeErrorBody(body: unknown): string | null {
  if (typeof body === "string") return body.trim() ? body.trim().slice(0, 300) : null;
  if (!isRecord(body)) return null;
  const detail = body["detail"] ?? body["message"] ?? body["error"];
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (!isRecord(item)) return String(item);
        const loc = Array.isArray(item["loc"]) ? `${item["loc"].join(".")}: ` : "";
        return `${loc}${String(item["msg"] ?? JSON.stringify(item))}`;
      })
      .join("; ");
  }
  if (detail != null) return JSON.stringify(detail);
  return null;
}

export interface RequestOptions {
  method?: "GET" | "POST";
  json?: unknown;
  formData?: FormData;
  timeoutMs?: number;
  /** Overrides the configured base URL (used by the Settings connection test). */
  baseUrl?: string;
}

/**
 * The one place that talks HTTP to the backend. Resolves with the parsed JSON
 * body, and throws ApiError for anything else: unreachable, timed out, a
 * non-2xx status or a body that is not JSON.
 */
export async function apiRequest(path: string, options: RequestOptions = {}): Promise<unknown> {
  const url = `${normalizeBaseUrl(options.baseUrl ?? getApiBaseUrl())}${path}`;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const init: RequestInit = {
    method: options.method ?? "GET",
    signal: controller.signal,
    headers: { Accept: "application/json" },
  };
  if (options.formData) {
    init.body = options.formData;
  } else if (options.json !== undefined) {
    init.body = JSON.stringify(options.json);
    init.headers = { Accept: "application/json", "Content-Type": "application/json" };
  }

  let response: Response;
  let text: string;
  try {
    response = await fetch(url, init);
    text = await response.text();
  } catch {
    if (timedOut) {
      throw new ApiError(
        "timeout",
        `The backend did not answer within ${Math.round(timeoutMs / 1000)} seconds.`,
        url,
      );
    }
    throw new ApiError(
      "network",
      "Could not reach the backend. Check that it is running, that the API address is right, and that it allows requests from this site (CORS).",
      url,
    );
  } finally {
    clearTimeout(timer);
  }

  let body: unknown = null;
  let parsed = true;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      parsed = false;
      body = text;
    }
  }

  if (!response.ok) {
    const detail = describeErrorBody(body);
    throw new ApiError(
      "http",
      `The backend returned an error (${response.status})${detail ? `: ${detail}` : "."}`,
      url,
      response.status,
      body,
    );
  }
  if (!parsed) {
    throw new ApiError("parse", "The backend answered, but not with JSON.", url, response.status, body);
  }
  return body;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
