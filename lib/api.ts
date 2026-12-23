import { currentLanguage, tr } from "@/lib/i18n";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

// A very common deployment mistake: the host never got NEXT_PUBLIC_API_URL, so the built app still calls localhost.
if (typeof window !== "undefined" && process.env.NODE_ENV === "production" && BASE.startsWith("http://localhost") && !/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) {
  console.error(`[Loop] This app is calling ${BASE}. Set NEXT_PUBLIC_API_URL (or API_ORIGIN) on your host and rebuild.`);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

/** The API writes its messages in the language the app is showing. */
const languageHeader = () => ({ "X-Loop-Language": currentLanguage() });

let onUnauthorized: (() => void) | undefined;

/** Called when the server says the session is gone (expired, signed out elsewhere). */
export function setUnauthorizedHandler(fn: (() => void) | undefined) {
  onUnauthorized = fn;
}

interface RequestOptions {
  /** Let the request finish even if the page is closing (for saving on the way out). */
  keepalive?: boolean;
}

async function request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: "include", // send the session cookie to the API
      keepalive: options.keepalive,
      headers: body === undefined ? languageHeader() : { "Content-Type": "application/json", ...languageHeader() },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK", tr("Can’t reach the server."));
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith("/auth/")) onUnauthorized?.();
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "ERROR", json?.error?.message ?? res.statusText);
  return json as T;
}

/** A file from the API (an export): its bytes and the name the server gave it. Errors come back as JSON like any other call. */
async function download(path: string, fallbackName: string): Promise<{ blob: Blob; filename: string }> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { credentials: "include", headers: languageHeader() });
  } catch {
    throw new ApiError(0, "NETWORK", tr("Can’t reach the server."));
  }
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    if (res.status === 401) onUnauthorized?.();
    throw new ApiError(res.status, json?.error?.code ?? "ERROR", json?.error?.message ?? res.statusText);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1];
  return { blob: await res.blob(), filename: name ?? fallbackName };
}

/** Sends a file as the raw request body (an import) and reads the JSON answer. */
async function upload<T>(path: string, file: Blob, headers: Record<string, string> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/octet-stream", ...languageHeader(), ...headers }, body: file });
  } catch {
    throw new ApiError(0, "NETWORK", tr("Can’t reach the server."));
  }
  const json = await res.json().catch(() => null);
  if (res.status === 401) onUnauthorized?.();
  if (res.status === 413) throw new ApiError(413, "TOO_LARGE", tr("That file is larger than 10 MB."));
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "ERROR", json?.error?.message ?? res.statusText);
  return json as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown, options?: RequestOptions) => request<T>("PATCH", path, body, options),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  del: <T = void>(path: string, body?: unknown) => request<T>("DELETE", path, body),
  download,
  upload,
};
