import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isValidProduct, filterReleases } from "../assets/site-data.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "data/products.json"), "utf8"));

test("every catalog project has a valid detail page and documented interfaces", () => {
  assert.ok(Array.isArray(catalog.products) && catalog.products.length >= 8);
  const slugs = catalog.products.map((item) => item.slug);
  assert.equal(new Set(slugs).size, slugs.length, "product slugs must be unique");
  for (const product of catalog.products) {
    assert.equal(isValidProduct(product), true, product.slug + " must satisfy the public product contract");
    assert.equal(fs.existsSync(path.join(root, "products", product.slug + ".html")), true, product.slug + " detail page must exist");
    assert.equal(fs.existsSync(path.join(root, "documentation", product.docPath)), true, product.slug + " documentation page must exist");
  }
});

test("release center can filter releases to a specific product", () => {
  const releases = [
    { id: "spine-link@1.0.0", product: "Spine-Link", productSlug: "spine-link", version: "1.0.0", channel: "stable", title: "First release", summary: "A release summary", notes: "Release notes go here.", publishedAt: "2026-01-01T00:00:00Z" },
    { id: "spine-resize@2.0.0", product: "Spine Resize", productSlug: "spine-resize", version: "2.0.0", channel: "stable", title: "Second release", summary: "A release summary", notes: "Release notes go here.", publishedAt: "2026-02-01T00:00:00Z" }
  ];
  assert.deepEqual(filterReleases(releases, "spine-link").map((item) => item.id), ["spine-link@1.0.0"]);
  assert.equal(filterReleases(releases).length, 2);
});

test("the release workflow exposes every catalogued product", () => {
  const workflow = fs.readFileSync(path.join(root, ".github/workflows/publish-release.yml"), "utf8");
  for (const product of catalog.products) {
    assert.match(workflow, new RegExp("^\\s+- " + product.slug + "$", "m"), product.slug + " must be selectable for release");
  }
});
