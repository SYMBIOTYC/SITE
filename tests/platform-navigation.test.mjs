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
  assert.match(nav, /href="https:\/\/platform\.symbiotyc\.net\/?"[^>]*>SYMBIOTYC CLOUD<\/a>/i);
});

test("CLOUD platform navigation links back to the main SYMBIOTYC site", () => {
  const nav = platform.match(/<nav class="nav"[\s\S]*?<\/nav>/)?.[0] ?? "";
  assert.match(nav, /href="https:\/\/symbiotyc\.net\/?"[^>]*>SYMBIOTYC<\/a>/i);
});

test("platform mobile navigation uses the shared accessible site menu", () => {
  const i18n = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(platform, /id="platform-navigation"/);
  assert.match(platform, /assets\/i18n\.mjs/);
  assert.match(i18n, /mountMobileNavigation\(\)/);
  assert.match(css, /body\.mobile-nav-open header \.nav/);
});

test("platform header and owner preview fit narrow mobile viewports", () => {
  const css = fs.readFileSync(path.join(root, "platform/platform.css"), "utf8");
  assert.match(css, /\.platform-topbar \.spacer,\.platform-topbar \.external-link\s*\{\s*display:\s*none/);
  assert.match(css, /\.platform-brand b\s*\{\s*display:\s*inline/);
  assert.match(css, /\.owner-preview-link\s*\{[^}]*max-width:\s*calc\(100% - 53px\)/);
});

test("platform visual caption text meets the site's minimum contrast threshold", () => {
  const css = fs.readFileSync(path.join(root, "platform/platform.css"), "utf8");
  assert.match(css, /\.visual-caption\s*\{[^}]*color:\s*#777e88/i);
});
