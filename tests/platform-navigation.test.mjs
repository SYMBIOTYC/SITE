import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const main = fs.readFileSync(path.join(root, "index.html"), "utf8");
const platform = fs.readFileSync(path.join(root, "platform/index.html"), "utf8");

test("main site navigation links to the public CLOUD platform", () => {
  const nav = main.match(/<nav class="nav"[\s\S]*?<\/nav>/)?.[0] ?? "";
  assert.match(nav, /href="https:\/\/platform\.symbiotyc\.net\/?"[^>]*>CLOUD<\/a>/i);
});

test("CLOUD platform navigation links back to the main SYMBIOTYC site", () => {
  const nav = platform.match(/<nav class="nav"[\s\S]*?<\/nav>/)?.[0] ?? "";
  assert.match(nav, /href="https:\/\/symbiotyc\.net\/?"[^>]*>SYMBIOTYC<\/a>/i);
});

test("platform mobile navigation has an accessible working toggle", () => {
  const script = fs.readFileSync(path.join(root, "platform/platform.mjs"), "utf8");
  const css = fs.readFileSync(path.join(root, "platform/platform.css"), "utf8");
  assert.match(platform, /class="platform-nav-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="platform-navigation"/);
  assert.match(platform, /id="platform-navigation"/);
  assert.match(script, /navigationToggle\.addEventListener\("click"/);
  assert.match(script, /platform-nav-open/);
  assert.match(css, /body\.platform-nav-open \.platform-topbar nav/);
});

test("platform visual caption text meets the site's minimum contrast threshold", () => {
  const css = fs.readFileSync(path.join(root, "platform/platform.css"), "utf8");
  assert.match(css, /\.visual-caption\s*\{[^}]*color:\s*#777e88/i);
});
