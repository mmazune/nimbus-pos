export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NETWORK_ERROR"
  | "REQUEST_TIMEOUT"
  | "SHIFT_NOT_OPEN"
  | "ORDER_NOT_OWNED_BY_WAITER"
  | "ORDER_TRANSITION_NOT_WAITER_SAFE"
  | string;

export type ApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
  branchId?: string | null;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;
  details?: unknown;

  constructor({
    status,
    code,
    message,
    details,
  }: {
    status: number;
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isAuthError() {
    return this.status === 401 || this.code === "UNAUTHORIZED";
  }

  get isForbidden() {
    return this.status === 403 || this.code === "FORBIDDEN";
  }
}

export function shouldRetryApiRequest(failureCount: number, error: unknown) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 1;
}

function normalizeApiBaseUrl(value: string | undefined) {
  const withoutTrailingSlash = (value || "http://localhost:3001").trim().replace(/\/+$/, "");
  return withoutTrailingSlash.replace(/\/api$/i, "");
}

/**
 * S0 part 6: which API this app talks to is read while it runs, not baked into the build (V3-87).
 * In order: the machine's own setting (localStorage "nimbus.api", set on the machine), then the small
 * file beside the app (`/nimbus.json`, `{ "api": "https://…" }`, read once at start by
 * loadRuntimeConfig), then the address the build was given (NEXT_PUBLIC_API_BASE_URL), then
 * http://localhost:3001 as before. One build serves any number of venues.
 */
export const API_SETTING_KEY = "nimbus.api";
export const RUNTIME_CONFIG_PATH = "/nimbus.json";
let apiFromFile: string | null = null;

export function apiBase(): string {
  if (typeof window !== "undefined") {
    try {
      const own = window.localStorage.getItem(API_SETTING_KEY);
      if (own && own.trim()) return normalizeApiBaseUrl(own);
    } catch {
      /* storage blocked: the file or the build decides */
    }
  }
  if (apiFromFile) return normalizeApiBaseUrl(apiFromFile);
  return normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL);
}

let configRead: Promise<void> | null = null;

/**
 * Reads the small file beside the app once; every call to the API waits for it (a local file: a few
 * milliseconds). A missing or broken file, or one slower than 3 s, leaves the build's address.
 */
export function loadRuntimeConfig(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (!configRead) {
    configRead = (async () => {
      const controller = new AbortController();
      const t = globalThis.setTimeout(() => controller.abort(), 3_000);
      try {
        const r = await fetch(RUNTIME_CONFIG_PATH, { cache: "no-store", signal: controller.signal });
        if (!r.ok) return;
        const j = (await r.json()) as { api?: unknown };
        if (typeof j.api === "string" && j.api.trim()) apiFromFile = j.api.trim();
      } catch {
        /* no file: the build's address stands */
      } finally {
        globalThis.clearTimeout(t);
      }
    })();
  }
  return configRead;
}

/**
 * The raw door for what is not JSON (a document, a file to download), with the same address as every
 * other call. Errors are passed through as fetch gives them, so each caller keeps its own words.
 */
export async function apiRaw(path: string, init: Omit<RequestInit, "method" | "body"> & { method?: "GET" } = {}): Promise<Response> {
  await loadRuntimeConfig();
  // Reads only: every write goes through apiRequest, the one function for writes.
  return fetch(`${apiBase()}${normalizePath(path)}`, { ...init, method: "GET" });
}

function normalizePath(path: string) {
  return path.startsWith("/") ? path : `/${path}`;
}

function codeFromStatus(status: number): ApiErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  return `HTTP_${status}`;
}

async function parseResponseBody(response: Response) {
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  if (!text) return null;

  if (!contentType.includes("application/json")) {
    return { message: text };
  }

  return JSON.parse(text);
}

function buildApiError(response: Response, payload: unknown) {
  const body = payload as {
    message?: string | string[];
    error?: { code?: string; message?: string; requestId?: string } | string;
    statusCode?: number;
  } | null;

  const nestedError = typeof body?.error === "object" ? body.error : null;
  const rawMessage = nestedError?.message || body?.message || response.statusText;
  const message = Array.isArray(rawMessage) ? rawMessage.join(", ") : rawMessage;
  const code = nestedError?.code || codeFromStatus(response.status);

  return new ApiError({
    status: response.status,
    code,
    message: message || "Request failed",
    details: payload,
  });
}

function createRequestId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number, externalSignal?: AbortSignal) {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort("timeout"), timeoutMs);

  function abortFromExternal() {
    controller.abort(externalSignal?.reason || "aborted");
  }

  if (externalSignal) {
    if (externalSignal.aborted) abortFromExternal();
    else externalSignal.addEventListener("abort", abortFromExternal, { once: true });
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortFromExternal);
  }
}

/**
 * Every answer from the API (or its absence) tells the screens whether the line is
 * up. The "Not connected" bar and the held-order sender listen for `nimbus-line`.
 */
export const LINE_EVENT = "nimbus-line";
let lineUp = true;
function lineSignal(up: boolean) {
  if (typeof window === "undefined" || up === lineUp) return;
  lineUp = up;
  window.dispatchEvent(new CustomEvent(LINE_EVENT, { detail: { up, at: Date.now() } }));
}
export function isLineUp() {
  return lineUp;
}

/**
 * The one function for every call to the API, and so for every write (S0-D17). A write is any method
 * but GET. Its place for later (T18A, T18B): a write that finds the line down may be kept on the
 * machine and sent again in order, here and nowhere else; the screens that call this do not change.
 * Today a write that finds the line down fails as before (NETWORK_ERROR), and the screen says so.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-Id": createRequestId(),
    ...options.headers,
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  if (options.branchId) {
    headers["X-Branch-Id"] = options.branchId;
  }

  await loadRuntimeConfig();
  const url = `${apiBase()}${normalizePath(path)}`;
  let response: Response;
  const timeoutMs = options.timeoutMs ?? 30_000;

  try {
    response = await fetchWithTimeout(url, {
      method: options.method || "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }, timeoutMs, options.signal);
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    if (aborted) {
      throw new ApiError({
        status: 0,
        code: "REQUEST_TIMEOUT",
        message: `Nimbus API did not respond within ${Math.round(timeoutMs / 1000)} seconds. Retry when the connection is stable.`,
        details: { url },
      });
    }

    const webOrigin = typeof window === "undefined" ? "this app" : window.location.origin;
    lineSignal(false);
    throw new ApiError({
      status: 0,
      code: "NETWORK_ERROR",
      message: `Cannot reach Nimbus API at ${apiBase()}. Check that the API is running and that CORS allows ${webOrigin}.`,
      details: { url, cause: error instanceof Error ? error.message : String(error) },
    });
  }

  // A gateway that cannot reach the API answers 502–504: the line is down as far as the screen goes.
  lineSignal(response.status < 502 || response.status > 504);

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await parseResponseBody(response);

  if (!response.ok) {
    throw buildApiError(response, payload);
  }

  return payload as T;
}
