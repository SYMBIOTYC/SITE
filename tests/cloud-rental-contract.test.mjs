import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = fs.readFileSync(path.join(root, "platform/index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "platform/platform.mjs"), "utf8");
const readme = fs.readFileSync(path.join(root, "platform/README.md"), "utf8");

test("the product is branded SYMBIOTYC CLOUD in browser and share metadata", () => {
  assert.match(page, /<title>SYMBIOTYC CLOUD/);
  assert.match(page, /property="og:site_name" content="SYMBIOTYC CLOUD"/);
  assert.match(page, /platform-brand[\s\S]*?SYMBIOTYC <b>CLOUD<\/b>/);
});

test("the rental selector offers all four operating-system server types", () => {
  for (const [id, label] of [
    ["linux-terminal", "Linux Terminal"],
    ["ubuntu-gui", "Ubuntu GUI"],
    ["windows-gui", "Windows GUI"],
    ["macos-gui", "macOS GUI"],
  ]) {
    assert.match(page, new RegExp(`data-machine-type="${id}"`));
    assert.ok(page.includes(label), `${label} is visible`);
  }
});

test("the lease selector offers 1, 7, 30 and 365 days plus a paid perpetual term", () => {
  for (const [term, days] of [["day", 1], ["week", 7], ["month", 30], ["year", 365]]) {
    assert.match(page, new RegExp(`data-term="${term}"[^>]*data-days="${days}"`));
  }
  assert.match(page, /data-term="forever"[^>]*data-paid="true"/);
  assert.match(page, /Навсегда|Бессрочно/);
  assert.match(page, /Платная аренда/);
});

test("one rental action reports unavailable capacity without creating a fake lease", () => {
  assert.match(page, /id="launchButton"[^>]*>Взять в аренду/);
  assert.match(page, /id="launchHint"/);
  assert.match(script, /launchButton\.addEventListener\("click"/);
  assert.match(script, /Нет свободных серверов|нет подтверждённых серверов/i);
  assert.match(page, /Нет подключённых серверов|публичных серверов пока нет/i);
});

test("rental selections are accessible and expose their current values", () => {
  assert.match(page, /aria-pressed="true"/);
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /id="selectedMachine"/);
  assert.match(page, /id="selectedTerm"/);
  assert.match(script, /aria-pressed/);
});

test("the published product contract lists every machine and lease term, with forever paid", () => {
  for (const token of ["linux-terminal", "ubuntu-gui", "windows-gui", "macos-gui", "day", "week", "month", "year", "forever"]) {
    assert.ok(readme.includes(token), `README contract includes ${token}`);
  }
  assert.match(readme, /forever[\s\S]*paid/i);
});
