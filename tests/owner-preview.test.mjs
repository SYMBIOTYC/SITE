import test from "node:test";
import assert from "node:assert/strict";
import { ownerPreviewUrl, initialiseOwnerPreview, OWNER_PREVIEW_STORAGE_KEY } from "../platform/owner-preview.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const moduleSource = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../platform/owner-preview.mjs"), "utf8");

function fakeBrowser({ hash = "", savedHost = null } = {}) {
  const data = new Map();
  if (savedHost) data.set(OWNER_PREVIEW_STORAGE_KEY, savedHost);
  const calls = { href: null, attributes: {}, removed: [], replaced: null, status: "" };
  const link = {
    set href(value) { calls.href = value; },
    removeAttribute(name) { calls.removed.push(name); },
    setAttribute(name, value) { calls.attributes[name] = value; },
  };
  const status = { set textContent(value) { calls.status = value; } };
  return {
    calls,
    storage: {
      getItem(key) { return data.get(key) ?? null; },
      setItem(key, value) { data.set(key, value); },
    },
    documentRef: {
      querySelector(selector) {
        return selector === "#ownerPreviewLink" ? link
          : selector === "#ownerPreviewStatus" ? status : null;
      },
    },
    locationRef: { hash, pathname: "/", search: "" },
    historyRef: { replaceState(_state, _title, url) { calls.replaced = url; } },
  };
}

test("owner preview accepts only a session-scoped random desktop hostname", () => {
  assert.equal(
    ownerPreviewUrl("desktop-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.symbiotyc.net"),
    "https://desktop-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.symbiotyc.net/vnc.html?autoconnect=true&resize=remote",
  );
  assert.equal(ownerPreviewUrl("desktop.symbiotyc.net"), null);
  assert.equal(ownerPreviewUrl("https://attacker.example"), null);
  assert.equal(ownerPreviewUrl("desktop-not-a-token.symbiotyc.net"), null);
});

test("owner capability in the URL fragment is stored locally and removed from browser history", () => {
  const browser = fakeBrowser({
    hash: "#owner-preview-host=desktop-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.symbiotyc.net",
  });
  assert.equal(initialiseOwnerPreview({ ...browser, storageRef: browser.storage }), true);
  assert.equal(browser.calls.href, "https://desktop-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.symbiotyc.net/vnc.html?autoconnect=true&resize=remote");
  assert.equal(browser.calls.replaced, "/");
  assert.equal(browser.calls.attributes["aria-disabled"], "false");
});

test("owner preview never falls back to the shared Cloudflare Access hostname", () => {
  const browser = fakeBrowser();
  assert.equal(initialiseOwnerPreview({ ...browser, storageRef: browser.storage }), false);
  assert.equal(browser.calls.href, null);
  assert.equal(browser.calls.attributes["aria-disabled"], "true");
  assert.equal(browser.calls.attributes["tabindex"], "-1");
});


test("owner capability is limited to the current browser tab session", () => {
  assert.match(moduleSource, /globalThis\.sessionStorage/);
  assert.doesNotMatch(moduleSource, /globalThis\.localStorage/);
});
