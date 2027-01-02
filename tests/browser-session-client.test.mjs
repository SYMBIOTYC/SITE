import test from "node:test";
import assert from "node:assert/strict";
import {
  BROWSER_SESSION_API_URL,
  BrowserSessionError,
  createBrowserSessionClient,
} from "../assets/browser-session-client.mjs";

const sessionId = "b8d24a5d-1f91-4a5b-9a1b-c4ed9fdb68de";
const idempotencyKey = "7f7b89f8-9c8a-4b9f-9f3d-1bba2c0e9a61";
const validSession = {
  id: sessionId,
  status: "queued",
  createdAt: "2027-01-02T08:45:00.000Z",
  expiresAt: "2027-01-02T09:00:00.000Z",
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("Access verification uses the canonical API and same-site credentials", async () => {
  let request;
  const client = createBrowserSessionClient({
    fetchImpl: async (url, options) => {
      request = { url, options };
      return jsonResponse({ ok: true, authenticated: true });
    },
  });

  const result = await client.checkAccess();
  assert.deepEqual(result, { authenticated: true });
  assert.equal(request.url, BROWSER_SESSION_API_URL);
  assert.equal(request.options.method, "GET");
  assert.equal(request.options.credentials, "include");
  assert.equal(request.options.cache, "no-store");
  assert.equal(request.options.headers.Accept, "application/json");
});

test("Access verification rejects an unauthenticated broker response", async () => {
  const client = createBrowserSessionClient({
    fetchImpl: async () => jsonResponse({ ok: false, error: "authentication_required" }, 401),
  });

  await assert.rejects(client.checkAccess(), error => {
    assert.ok(error instanceof BrowserSessionError);
    assert.equal(error.status, 401);
    assert.equal(error.code, "authentication_required");
    return true;
  });
});

test("session creation sends TTL and UUID idempotency with credentials included", async () => {
  let request;
  const client = createBrowserSessionClient({
    idempotencyKeyFactory: () => idempotencyKey,
    fetchImpl: async (url, options) => {
      request = { url, options };
      return jsonResponse({ ok: true, session: validSession, reused: false }, 202);
    },
  });

  const result = await client.createSession({ ttlSeconds: 900 });
  assert.equal(request.url, BROWSER_SESSION_API_URL);
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.credentials, "include");
  assert.equal(request.options.cache, "no-store");
  assert.equal(request.options.headers.Accept, "application/json");
  assert.equal(request.options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(request.options.body), {
    ttlSeconds: 900,
    idempotencyKey,
  });
  assert.deepEqual(result, { session: validSession, reused: false });
});

test("session creation validates TTL bounds before making a network request", async () => {
  let calls = 0;
  const client = createBrowserSessionClient({
    idempotencyKeyFactory: () => idempotencyKey,
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse({ ok: true, session: validSession });
    },
  });

  await assert.rejects(client.createSession({ ttlSeconds: 59 }), RangeError);
  await assert.rejects(client.createSession({ ttlSeconds: 3601 }), RangeError);
  await assert.rejects(client.createSession({ ttlSeconds: 900.5 }), RangeError);
  assert.equal(calls, 0);
});

test("session creation validates the idempotency key before making a network request", async () => {
  let calls = 0;
  const client = createBrowserSessionClient({
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse({ ok: true, session: validSession });
    },
  });

  await assert.rejects(
    client.createSession({ ttlSeconds: 900, idempotencyKey: "not-a-uuid" }),
    TypeError,
  );
  assert.equal(calls, 0);
});

test("closed admission is surfaced as a typed 503 error without pretending a session exists", async () => {
  const client = createBrowserSessionClient({
    idempotencyKeyFactory: () => idempotencyKey,
    fetchImpl: async () => jsonResponse({
      ok: false,
      error: "session_creation_disabled",
    }, 503),
  });

  await assert.rejects(client.createSession({ ttlSeconds: 900 }), error => {
    assert.ok(error instanceof BrowserSessionError);
    assert.equal(error.status, 503);
    assert.equal(error.code, "session_creation_disabled");
    return true;
  });
});

test("successful session responses expose only the public session fields", async () => {
  const client = createBrowserSessionClient({
    idempotencyKeyFactory: () => idempotencyKey,
    fetchImpl: async () => jsonResponse({
      ok: true,
      reused: true,
      session: { ...validSession, userKey: "a".repeat(64), workflowRunId: 1234 },
    }, 200),
  });

  const result = await client.createSession({ ttlSeconds: 900 });
  assert.deepEqual(result, {
    session: validSession,
    reused: true,
  });
  assert.equal("userKey" in result.session, false);
  assert.equal("workflowRunId" in result.session, false);
  assert.equal("ttlSeconds" in result.session, false);
});

test("malformed broker JSON and malformed session payloads fail closed", async () => {
  const invalidJsonClient = createBrowserSessionClient({
    fetchImpl: async () => new Response("not-json", { status: 200 }),
  });
  await assert.rejects(invalidJsonClient.checkAccess(), error => {
    assert.ok(error instanceof BrowserSessionError);
    assert.equal(error.code, "invalid_broker_response");
    return true;
  });

  const invalidSessionClient = createBrowserSessionClient({
    idempotencyKeyFactory: () => idempotencyKey,
    fetchImpl: async () => jsonResponse({ ok: true, session: { id: "invalid" }, reused: false }, 202),
  });
  await assert.rejects(invalidSessionClient.createSession({ ttlSeconds: 900 }), error => {
    assert.ok(error instanceof BrowserSessionError);
    assert.equal(error.code, "invalid_broker_response");
    return true;
  });
});
