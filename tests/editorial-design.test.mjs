import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const styles = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
const app = fs.readFileSync(path.join(root, "assets/site-app.mjs"), "utf8");

test("homepage has an editorial hero with responsive original artwork", () => {
  assert.match(home, /class="[^"]*\\beditorial-hero\\b/);
  assert.match(home, /class="hero-artwork"/);
  assert.match(home, /assets\/hero-art\.svg/);
  assert.match(home, /class="hero-bottom"/);
});

test("homepage presents creative, AI workflow and cloud stories with separate art", () => {
  assert.match(home, /class="capability-stories"/);
  for (const image of ["creative-art.svg", "ai-art.svg", "cloud-art.svg"]) {
    assert.ok(fs.existsSync(path.join(root, "assets", image)), image + " must be available");
    assert.ok(home.includes(image), image + " must be used by the homepage");
  }
});

test("product cards attach artwork to the matching product family", () => {
  assert.match(app, /PRODUCT_ART/);
  assert.match(app, /spine-animator/);
  assert.match(app, /cloud-psd-to-spine/);
  assert.match(app, /symbiotyc-cloud/);
  assert.match(app, /product-card-art/);
});

test("product, project and release detail pages include original artwork", () => {
  const productFiles = fs.readdirSync(path.join(root, "products")).filter((name) => name.endsWith(".html"));
  for (const file of productFiles) {
    const html = fs.readFileSync(path.join(root, "products", file), "utf8");
    assert.match(html, /class="product-page-art"/, file + " must have product art");
  }
  const projects = fs.readFileSync(path.join(root, "projects.html"), "utf8");
  const releases = fs.readFileSync(path.join(root, "releases.html"), "utf8");
  assert.match(projects, /portfolio-editorial-art/);
  assert.match(releases, /release-editorial-art/);
});

test("editorial design keeps the interface responsive and respects reduced motion", () => {
  assert.match(styles, /editorial-hero/);
  assert.match(styles, /capability-stories/);
  assert.match(styles, /@media\(max-width:650px\)/);
  assert.match(styles, /prefers-reduced-motion/);
});
