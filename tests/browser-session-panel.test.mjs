import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = fs.readFileSync(path.join(root, "products/cloud-runners.html"), "utf8");
const panel = fs.readFileSync(path.join(root, "assets/browser-session-panel.mjs"), "utf8");
const client = fs.readFileSync(path.join(root, "assets/browser-session-client.mjs"), "utf8");
const styles = fs.readFileSync(path.join(root, "assets/browser-sessions.css"), "utf8");
const master = JSON.parse(fs.readFileSync(path.join(root, "data/translations.json"), "utf8"));

test("Cloud Runners exposes a private Access login link and explicit sign-in verification", () => {
  assert.match(page, /id="browser-session-access"/);
  assert.match(page, /id="browser-session-login" href="https:\/\/api\.symbiotyc\.net\/v1\/browser-sessions"/);
  assert.match(page, /id="browser-session-login"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.match(page, /id="browser-session-verify"/);
  assert.match(page, /id="browser-session-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(page, /id="browser-session-create"[^>]*disabled/);
});

test("browser session UI offers only bounded TTLs and keeps request submission separate from login", () => {
  assert.match(page, /<option value="900">15 min<\/option>/);
  assert.match(page, /<option value="1800">30 min<\/option>/);
  assert.match(page, /<option value="3600">60 min<\/option>/);
  assert.match(panel, /verifyButton\.addEventListener\("click"/);
  assert.match(panel, /createButton\.addEventListener\("click"/);
  assert.match(panel, /if \(!authenticated \|\| creationDisabled \|\| createButton\.disabled\) return/);
  assert.match(panel, /setStatus\("accepted", "success"\)/);
});

test("browser session client uses one fixed same-site Broker endpoint and credentialed requests", () => {
  assert.match(client, /https:\/\/api\.symbiotyc\.net\/v1\/browser-sessions/);
  assert.match(client, /credentials:\s*"include"/);
  assert.match(client, /cache:\s*"no-store"/);
  assert.match(client, /method:\s*"GET"/);
  assert.match(client, /method:\s*"POST"/);
  assert.match(client, /idempotencyKey/);
  assert.match(client, /ttlSeconds < 60 \|\| ttlSeconds > 3600/);
  assert.doesNotMatch(client, /localStorage|sessionStorage|Authorization\s*:/);
  assert.doesNotMatch(panel, /localStorage|sessionStorage|Cf-Access-Jwt-Assertion|userKey/);
});

test("closed admission is rendered as no session created and keeps the create action closed", () => {
  assert.match(panel, /case "session_creation_disabled":/);
  assert.match(panel, /creationDisabled = true/);
  assert.match(panel, /createButton\.disabled = true/);
  assert.match(panel, /"Session creation is still disabled\. No session was created\."/);
  assert.match(panel, /result\.hidden = true/);
  assert.match(panel, /result\.hidden = false/);
});

test("session UI styles remain responsive and preserve visible keyboard focus", () => {
  assert.match(styles, /@media \(max-width: 650px\)/);
  assert.match(styles, /:focus-visible|focus-visible/);
  assert.match(styles, /browser-session-actions/);
});

test("Cloud Runners admission and status messages are translated in all supported site languages", () => {
  const keys = [
    "Request a browser workspace",
    "Verify sign-in",
    "Request browser session",
    "Session creation is still disabled. No session was created.",
    "Access verified. You can submit a session request.",
    "Could not verify sign-in. Open the Access link, complete sign-in, then retry.",
    "Session request accepted. The desktop is not connected yet.",
  ];
  for (const locale of ["uk", "ru", "fr", "zh"]) {
    const dictionary = master.languages[locale] || {};
    for (const key of keys) {
      assert.ok(dictionary[key], locale + " must translate " + key);
    }
    const runtime = JSON.parse(fs.readFileSync(
      path.join(root, "data/translations", locale + ".json"),
      "utf8",
    ));
    assert.deepEqual(runtime, dictionary, locale + " runtime translation must match the master source");
  }
});
