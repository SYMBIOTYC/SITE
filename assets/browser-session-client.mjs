export const BROWSER_SESSION_API_URL = "https://api.symbiotyc.net/v1/browser-sessions";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SESSION_STATUSES = new Set(["queued", "starting", "running", "stopping", "stopped", "failed"]);

export class BrowserSessionError extends Error {
  constructor(code, status = 0, retryAfterSeconds = null) {
    super(code || "browser_session_request_failed");
    this.name = "BrowserSessionError";
    this.code = typeof code === "string" && code ? code : "browser_session_request_failed";
    this.status = Number.isInteger(status) ? status : 0;
    this.retryAfterSeconds = Number.isInteger(retryAfterSeconds) && retryAfterSeconds > 0
      ? retryAfterSeconds
      : null;
  }
}

async function readJsonResponse(response) {
  let body;
  try {
    body = await response.json();
  } catch {
    throw new BrowserSessionError("invalid_broker_response", response?.status || 0);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BrowserSessionError("invalid_broker_response", response?.status || 0);
  }
  if (!response.ok) {
    throw new BrowserSessionError(
      typeof body.error === "string" ? body.error : "browser_session_request_failed",
      response.status,
      Number(response.headers?.get?.("retry-after")) || body.retryAfterSeconds || null,
    );
  }
  return body;
}

function publicSession(session) {
  if (!session || typeof session !== "object" || Array.isArray(session)) {
    throw new BrowserSessionError("invalid_broker_response", 0);
  }
  if (typeof session.id !== "string" || !UUID_PATTERN.test(session.id)
      || !SESSION_STATUSES.has(session.status)
      || typeof session.createdAt !== "string"
      || !Number.isFinite(Date.parse(session.createdAt))
      || typeof session.expiresAt !== "string"
      || !Number.isFinite(Date.parse(session.expiresAt))
      || Date.parse(session.expiresAt) <= Date.parse(session.createdAt)) {
    throw new BrowserSessionError("invalid_broker_response", 0);
  }
  return {
    id: session.id,
    status: session.status,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
  };
}

function createIdempotencyKey() {
  const randomUUID = globalThis.crypto?.randomUUID;
  if (typeof randomUUID !== "function") {
    throw new TypeError("A cryptographically secure UUID generator is required");
  }
  return randomUUID.call(globalThis.crypto);
}

export function createBrowserSessionClient({
  fetchImpl = globalThis.fetch,
  idempotencyKeyFactory = createIdempotencyKey,
} = {}) {
  if (typeof fetchImpl !== "function") {
    throw new TypeError("A Fetch API implementation is required");
  }
  if (typeof idempotencyKeyFactory !== "function") {
    throw new TypeError("An idempotency key factory is required");
  }

  async function checkAccess() {
    const response = await fetchImpl(BROWSER_SESSION_API_URL, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const body = await readJsonResponse(response);
    if (body.ok !== true || body.authenticated !== true) {
      throw new BrowserSessionError("invalid_broker_response", response.status);
    }
    return { authenticated: true };
  }

  async function createSession({ ttlSeconds = 900, idempotencyKey } = {}) {
    if (!Number.isInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 3600) {
      throw new RangeError("Session TTL must be an integer from 60 to 3600 seconds");
    }

    const key = idempotencyKey === undefined ? idempotencyKeyFactory() : idempotencyKey;
    if (typeof key !== "string" || !UUID_PATTERN.test(key)) {
      throw new TypeError("A valid UUID idempotency key is required");
    }

    const response = await fetchImpl(BROWSER_SESSION_API_URL, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttlSeconds, idempotencyKey: key }),
    });
    const body = await readJsonResponse(response);
    if (body.ok !== true) {
      throw new BrowserSessionError("invalid_broker_response", response.status);
    }

    return {
      session: publicSession(body.session),
      reused: body.reused === true,
    };
  }

  return Object.freeze({ checkAccess, createSession });
}
