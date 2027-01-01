import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterPortfolio, portfolioCounts } from "../assets/projects-data.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(root, "data/projects.json"), "utf8"));

test("the portfolio matches the dated 82-repository registry snapshot", () => {
  assert.equal(data.snapshotDate, "2026-12-31");
  assert.equal(data.projects.length, 82);
  assert.deepEqual(portfolioCounts(data.projects), {
    SYMBIOTYC: 11, SpineAnimator: 24, vladleopold: 45, "ukraine-devs": 2
  });
  assert.equal(new Set(data.projects.map((project) => project.id)).size, 82);
  for (const project of data.projects) {
    assert.match(project.url, /^https:\/\/github\.com\//);
    assert.ok(project.description.trim().length > 0);
    assert.ok(["public", "private", "unknown"].includes(project.visibility));
  }
});

test("portfolio filters company repositories separately from associated projects", () => {
  assert.equal(filterPortfolio(data.projects, "official").length, 35);
  assert.equal(filterPortfolio(data.projects, "SYMBIOTYC").length, 11);
  assert.equal(filterPortfolio(data.projects, "SpineAnimator").length, 24);
  assert.equal(filterPortfolio(data.projects, "associated").length, 47);
  assert.equal(filterPortfolio(data.projects, "all").length, 82);
});

test("portfolio search tolerates spacing and punctuation", () => {
  assert.deepEqual(filterPortfolio(data.projects, "all", "worker registry").map((project) => project.name), ["Worker-Registry"]);
  assert.ok(filterPortfolio(data.projects, "all", "PSD PSB").length > 0);
  assert.equal(filterPortfolio(data.projects, "official", "no-such-project").length, 0);
});

test("portfolio and public SA documentation routes exist", () => {
  for (const file of [
    "projects.html", "assets/projects-page.mjs", "assets/company-theme.css", "assets/extended-theme.css",
    "documentation/sa-system-map.html", "documentation/sa-architecture.html",
    "documentation/sa-project-lifecycle.html", "documentation/sa-infrastructure.html",
    "documentation/sa-integration-status.html"
  ]) assert.equal(fs.existsSync(path.join(root, file)), true, file);
  const html = fs.readFileSync(path.join(root, "projects.html"), "utf8");
  assert.match(html, /id="portfolio-search"/);
  assert.match(html, /data-portfolio-filter="official"/);
});
