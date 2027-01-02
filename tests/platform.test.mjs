import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = fs.readFileSync(path.join(root, "platform/index.html"), "utf8");

test("public platform offers the four exact workspace lease terms", () => {
  for (const [term, seconds] of [
    ["hour", "3600"],
    ["day", "86400"],
    ["month", "2592000"],
    ["year", "31536000"],
  ]) {
    assert.match(page, new RegExp('data-term="' + term + '"[^>]*data-seconds="' + seconds + '"'));
  }
});

test("public workspace launch does not require a Cloudflare Access or user-account sign-in", () => {
  assert.match(page, /id="launchButton"/);
  assert.doesNotMatch(page, /Cloudflare Access|cf-access|Sign in required|Log in to continue/i);
  assert.match(page, /Anonymous access|Без аккаунта|Анонимный доступ/i);
});

test("the UI never pretends an Ubuntu VM can start without an enrolled persistent host", () => {
  assert.match(page, /id="capacityStatus"/);
  assert.match(page, /No persistent Ubuntu host|Нет подключённых постоянных Ubuntu-хостов/i);
  assert.match(page, /id="launchButton"[^>]*disabled/);
});

test("the platform documents private browser access and outbound service connections", () => {
  assert.match(page, /noVNC|Browser workspace/i);
  assert.match(page, /SSH/i);
  assert.match(page, /HTTPS tunnel|HTTPS-туннел/i);
});
