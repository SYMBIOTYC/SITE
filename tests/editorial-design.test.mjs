import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const styles = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
const app = fs.readFileSync(path.join(root, "assets/site-app.mjs"), "utf8");

test("homepage keeps an editorial hero and original brand artwork", () => {
  assert.match(home, /class="[^"]*editorial-hero/);
  assert.match(home, /class="hero-artwork"/);
  assert.match(home, /assets\/hero-art\.svg/);
});

test("homepage renders nine featured projects in a full-bleed five-column grid", () => {
  assert.match(home, /id="featured-project-grid"/);
  assert.match(home, /id="all-company-projects"/);
  assert.match(app, /FEATURED_PROJECT_IDS/);
  assert.equal((app.match(/"spineanimator\//g) || []).length + (app.match(/"symbiotyc\//g) || []).length, 9);
  assert.match(styles, /grid-template-columns:\s*repeat\(5,/);
  assert.match(styles, /#featured-project-grid\{[^}]*width:100vw/);
});

test("the 11 product pages retain their illustration references", () => {
  const productFiles = fs.readdirSync(path.join(root, "products")).filter((name) => name.endsWith(".html"));
  assert.equal(productFiles.length, 11);
  for (const file of productFiles) {
    const html = fs.readFileSync(path.join(root, "products", file), "utf8");
    assert.match(html, /class="product-page-art"/, file + " must have product art");
  }
});

test("the site uses a dark palette and responsive project grids", () => {
  assert.match(styles, /color-scheme:\s*dark/);
  assert.match(styles, /html,body\{background:#080808/i);
  assert.match(styles, /grid-template-columns:\s*repeat\(5,/);
  assert.match(styles, /width:100vw/);
  assert.match(styles, /@media\(max-width:620px\)/);
  assert.match(styles, /prefers-reduced-motion/);
});

test("footer uses a logo image directly with no circular wrapper", () => {
  const i18n = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  const mount = i18n.match(/function mountFooterMark\(\)[\s\S]*?\n}/)?.[0] || "";
  assert.match(mount, /className = "footer-logo"/);
  assert.match(mount, /footer\.prepend\(image\)/);
  assert.doesNotMatch(mount, /createElement\("span"\)/);
  assert.match(styles, /\.footer-logo\{/);
  assert.match(styles, /\.footer-symbol\{display:contents/i);
});

test("homepage contains less than 200 words of static copy", () => {
  const visible = home
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  assert.ok(visible.split(" ").filter(Boolean).length < 200);
});

test("hero artwork follows the SYMBIOTYC dark signal palette", () => {
  const artwork = fs.readFileSync(path.join(root, "assets/hero-art.svg"), "utf8");
  assert.match(artwork, /#07090d/i);
  assert.match(artwork, /#6f9cff/i);
  assert.match(artwork, /#f28a4b/i);
  assert.doesNotMatch(artwork, /#f8f4ed|#e7dfd6/i);
});

test("homepage exposes the company overview and product portfolio anchors", () => {
  assert.match(home, /class="hero editorial-hero" id="overview"/);
  assert.match(home, /<h2 id="products">Built across the ecosystem\\.<\\/h2>/);
});
