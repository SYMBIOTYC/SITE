import test from "node:test";
import assert from "node:assert/strict";
import { sortReleases, isValidRelease, groupRoadmap, isValidProduct } from "../assets/site-data.mjs";

test("sorts releases newest first", () => {
  const result = sortReleases([
    { id: "old", publishedAt: "2026-01-01T00:00:00Z" },
    { id: "new", publishedAt: "2026-12-01T00:00:00Z" },
  ]);
  assert.deepEqual(result.map((release) => release.id), ["new", "old"]);
});

test("rejects malformed release data before rendering", () => {
  assert.equal(isValidRelease({ id: "cloud@1.2.0", product: "Cloud", productSlug: "cloud", version: "1.2.0", title: "Release", summary: "Summary", notes: "Notes", publishedAt: "2026-12-01T00:00:00Z", channel: "stable" }), true);
  assert.equal(isValidRelease({ id: "<script>", version: "1", title: null }), false);
  assert.equal(isValidRelease({ id: "x@1.0.0", product: "X", productSlug: "x", version: "1.0.0", title: "X release", summary: "A valid summary", notes: "Some notes", publishedAt: "2026-12-01T00:00:00Z", channel: "stable", url: "javascript:alert(1)" }), false);
});

test("groups roadmap items in a stable workflow order", () => {
  const groups = groupRoadmap([
    { id: "a", title: "A", area: "A", description: "A", status: "PLANNED" },
    { id: "b", title: "B", area: "B", description: "B", status: "IN_PROGRESS" },
    { id: "c", title: "C", area: "C", description: "C", status: "IN_REVIEW" },
    { id: "d", title: "D", area: "D", description: "D", status: "RELEASED" },
  ]);
  assert.deepEqual(groups.map((group) => group.status), ["IN_PROGRESS", "IN_REVIEW", "PLANNED", "RELEASED"]);
});

test("validates product detail page paths", () => {
  assert.equal(isValidProduct({
    slug:"spine-link",name:"Spine-Link",category:"Animation delivery",
    tagline:"Share animation previews.",summary:"A product summary.",description:"A complete product description.",
    publicUrl:"https://spine-link.vercel.app/",repoUrl:"https://github.com/vladleopold/spine-link",
    docPath:"spine-link.html",interfaces:[["Preview","Open a preview."]],
    capabilities:["Preview"],boundaries:["Runtime checks remain separate."]
  }), true);
  assert.equal(isValidProduct({
    slug:"bad",name:"Bad",category:"Animation delivery",tagline:"x",summary:"x",description:"x",
    publicUrl:"javascript:alert(1)",repoUrl:"https://github.com/example/repo",
    docPath:"../../bad.html",interfaces:[["x","y"]],capabilities:["x"],boundaries:["x"]
  }), false);
});
