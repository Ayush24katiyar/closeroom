const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
const defaultApiUrl =
  process.env.NODE_ENV === "production" ? "" : "http://localhost:8000";

export const API_URL = (configuredApiUrl || defaultApiUrl).replace(/\/+$/, "");

export const API_BASE = `${API_URL}/api/v1`;

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type QueryValue = string | number | boolean | undefined | null;

export interface ApiFetchOptions {
  method?: string;
  /** JSON request body (serialized automatically). */
  body?: unknown;
  /** Query string parameters; undefined, null and "" are omitted. */
  query?: Record<string, QueryValue>;
  /** Multipart body; sent as-is without a Content-Type header. */
  formData?: FormData;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /**
   * How a 2xx body is decoded: "json" (default), "blob" (binary downloads),
   * or "response" (raw Response; caller handles body/headers).
   */
  responseType?: "json" | "blob" | "response";
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const isAbsolute = /^https?:\/\//i.test(path);
  const base = isAbsolute
    ? path
    : `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;

  if (!query) return base;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }

  const search = params.toString();
  if (!search) return base;
  return `${base}${base.includes("?") ? "&" : "?"}${search}`;
}

function defaultMessageForStatus(status: number): string {
  if (status === 400) return "Please check the details and try again.";
  if (status === 401) return "Please sign in to continue.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return "We could not find what you were looking for.";
  if (status === 409) return "That action conflicts with existing data.";
  if (status === 422) return "Please check the highlighted fields.";
  if (status === 429) return "Too many requests. Please try again shortly.";
  if (status >= 500) return "The server had a problem. Please try again.";
  return `Request failed (${status}).`;
}

/** Turn FastAPI-style `detail` arrays or field-error maps into one line. */
function describeValidation(value: unknown): string | null {
  if (Array.isArray(value)) {
    const parts = value
      .map((entry) => {
        if (typeof entry === "string") return entry;
        if (!entry || typeof entry !== "object") return null;
        const item = entry as Record<string, unknown>;
        const msg =
          typeof item.msg === "string"
            ? item.msg
            : typeof item.message === "string"
              ? item.message
              : null;
        if (!msg) return null;
        const loc = Array.isArray(item.loc) ? item.loc : null;
        const field =
          loc && loc.length > 0
            ? String(loc[loc.length - 1])
            : typeof item.field === "string"
              ? item.field
              : null;
        return field && field !== "__root__" ? `${field}: ${msg}` : msg;
      })
      .filter((part): part is string => Boolean(part));
    return parts.length > 0 ? parts.join("; ") : null;
  }

  if (value && typeof value === "object") {
    const parts = Object.entries(value as Record<string, unknown>).flatMap(
      ([field, fieldValue]) => {
        if (typeof fieldValue === "string") return [`${field}: ${fieldValue}`];
        if (Array.isArray(fieldValue)) {
          return fieldValue
            .filter((item): item is string => typeof item === "string")
            .map((msg) => `${field}: ${msg}`);
        }
        return [];
      },
    );
    return parts.length > 0 ? parts.join("; ") : null;
  }

  if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}

function errorFromResponse(
  status: number,
  data: unknown,
  rawText: string,
): ApiError {
  let code = `http_${status}`;
  let message = defaultMessageForStatus(status);

  if (data && typeof data === "object" && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    if (typeof record.code === "string" && record.code) code = record.code;

    const detailMessage =
      typeof record.detail === "string" || Array.isArray(record.detail)
        ? describeValidation(record.detail)
        : null;
    const errorsMessage = record.errors
      ? describeValidation(record.errors)
      : null;
    const plainMessage =
      typeof record.message === "string" && record.message.trim()
        ? record.message.trim()
        : null;

    // Two shapes: FastAPI RequestValidationError has a generic string
    // `detail` plus an `errors` array of field messages (prefer `errors`);
    // AppError has a human `detail` plus an `errors` details object (prefer
    // `detail`, since the object is raw metadata rather than a message).
    const detailIsNonEmptyString =
      typeof record.detail === "string" && record.detail.trim().length > 0;
    const hasErrorsDetailsObject =
      record.errors != null && !Array.isArray(record.errors);
    message =
      detailIsNonEmptyString && hasErrorsDetailsObject
        ? (detailMessage ?? errorsMessage ?? plainMessage ?? message)
        : (errorsMessage ?? detailMessage ?? plainMessage ?? message);
  } else if (typeof data === "string" && data.trim() && data.length <= 300) {
    message = data.trim();
  } else if (!data && rawText.trim() && rawText.trim().length <= 300) {
    message = rawText.trim();
  }

  return new ApiError(status, code, message, data ?? undefined);
}

const NETWORK_ERROR_MESSAGE =
  "Unable to reach the server. Check your connection and try again.";

/**
 * Typed fetch wrapper for the CloseRoom API.
 *
 * Intended for client components ("use client"): cookies are sent via
 * `credentials: "include"` from the browser. Never call `fetch` directly from
 * components — wrap endpoints in `src/lib/api/<domain>.ts` using this helper.
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    query,
    formData,
    signal,
    headers,
    responseType = "json",
  } = options;
  const url = buildUrl(path, query);

  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  let payload: BodyInit | undefined;
  if (formData) {
    payload = formData;
  } else if (typeof FormData !== "undefined" && body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    if (!requestHeaders.has("Content-Type")) {
      requestHeaders.set("Content-Type", "application/json");
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: payload,
      credentials: "include",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
  }

  if (!response.ok) {
    const rawText = await response.text();
    let data: unknown = undefined;
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = undefined;
      }
    }
    throw errorFromResponse(response.status, data, rawText);
  }

  if (responseType === "response") {
    return response as T;
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  if (responseType === "blob") {
    const blob = await response.blob();
    return (blob.size > 0 ? blob : undefined) as T;
  }

  const rawText = await response.text();
  let data: unknown = undefined;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = undefined;
    }
  }

  if (rawText && data === undefined) {
    throw new ApiError(
      response.status,
      "invalid_response",
      "Unexpected response from the server.",
    );
  }

  return data as T;
}

/** Human-readable message for any thrown value, safe to show in the UI. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}
