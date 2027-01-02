import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = fs.readFileSync(path.join(root, "platform/index.html"), "utf8");

test("public SYMBIOTYC CLOUD offers the four server types and five rental terms", () => {
  for (const type of ["linux-terminal", "ubuntu-gui", "windows-gui", "macos-gui"]) {
    assert.match(page, new RegExp(`data-machine-type="${type}"`));
  }
  for (const [term, days] of [["day", "1"], ["week", "7"], ["month", "30"], ["year", "365"], ["forever", "0"]]) {
    assert.match(page, new RegExp(`data-term="${term}"[^>]*data-days="${days}"`));
  }
  assert.match(page, /data-term="forever"[^>]*data-paid="true"/);
});

test("public rental does not require Cloudflare Access or user-account sign-in", () => {
  assert.match(page, /id="launchButton"/);
  assert.doesNotMatch(page, /Cloudflare Access|cf-access|Sign in required|Log in to continue/i);
  assert.match(page, /Без обязательной регистрации|Без аккаунта/);
});

test("the UI reports an empty public host pool instead of pretending a server started", () => {
  assert.match(page, /id="capacityStatus"/);
  assert.match(page, /Публичных серверов пока нет/);
  assert.match(page, /data-available="false"/);
  assert.doesNotMatch(page, /id="launchButton"[^>]*disabled/);
});

test("server connection methods are described without publishing shared endpoints", () => {
  assert.match(page, /noVNC|web desktop/i);
  assert.match(page, /SSH/);
  assert.match(page, /HTTPS-туннель/);
  assert.match(page, /RDP/);
});
