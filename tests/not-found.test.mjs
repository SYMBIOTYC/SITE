import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "404.html"), "utf8");
const styles = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");

test("custom 404 page is branded, noindex and points to useful destinations", () => {
  assert.match(html, /<title>[^<]*404[^<]*SYMBIOTYC[^<]*<\/title>/i);
  assert.match(html, /<meta\s+name=["']robots["']\s+content=["']noindex,follow["']/i);
  assert.match(html, /assets\/company-theme\.css/);
  assert.match(html, /class=["'][^"']*not-found-page[^"']*["']/);
  assert.match(html, /<h1[^>]*>That page isn.t here\.<\/h1>/i);
  assert.match(html, /href=["']\.\/index\.html["']/);
  assert.match(html, /href=["']\.\/projects\.html["']/);
  assert.match(html, /href=["']\.\/documentation\/index\.html["']/);
  assert.match(styles, /\.not-found-page\s*\{/);
});
