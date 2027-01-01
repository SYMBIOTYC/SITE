import test from "node:test";
import assert from "node:assert/strict";
import { createReleaseRecord } from "../scripts/publish-release.mjs";

const validInput = {
  product: "SYMBIOTYC Cloud", productSlug: "symbiotyc-cloud", version: "1.2.0", channel: "stable",
  title: "Cloud platform update", summary: "New compute and automation capabilities.",
  notes: "Improved runner orchestration and deployment reliability.",
  url: "https://github.com/SYMBIOTYC/CLOUD/releases/tag/v1.2.0",
};

test("creates a normalized release record", () => {
  const record = createReleaseRecord(validInput, [], "2027-01-01T10:00:00.000Z");
  assert.equal(record.id, "symbiotyc-cloud@1.2.0");
  assert.equal(record.channel, "stable");
  assert.equal(record.publishedAt, "2027-01-01T10:00:00.000Z");
});

test("uses canonical product metadata and rejects unknown catalog slugs", () => {
  const products = [{ slug: "symbiotyc-cloud", name: "SYMBIOTYC Cloud" }];
  const record = createReleaseRecord({ ...validInput, product: "Untrusted display name" }, [], "2027-01-01T10:00:00.000Z", products);
  assert.equal(record.product, "SYMBIOTYC Cloud");
  assert.throws(() => createReleaseRecord({ ...validInput, productSlug: "unknown-project" }, [], undefined, products), /Unknown product slug/);
});

test("rejects duplicate product versions", () => {
  const existing = [{ id: "symbiotyc-cloud@1.2.0" }];
  assert.throws(() => createReleaseRecord(validInput, existing), /already exists/);
});

test("rejects invalid version and non-HTTPS release URLs", () => {
  assert.throws(() => createReleaseRecord({ ...validInput, version: "latest" }), /semantic version/);
  assert.throws(() => createReleaseRecord({ ...validInput, url: "javascript:alert(1)" }), /HTTPS/);
});
