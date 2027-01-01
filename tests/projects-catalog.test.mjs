import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterPortfolio, portfolioCounts, projectArtworkPath, shortDescription } from "../assets/projects-data.mjs";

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
  assert.ok(filterPortfolio(data.projects, "all", "worker registry").some((project) => project.name === "Worker-Registry"));
  assert.ok(filterPortfolio(data.projects, "all", "PSD PSB").length > 0);
  assert.equal(filterPortfolio(data.projects, "official", "no-such-project").length, 0);
});

test("portfolio and public SA documentation routes exist", () => {
  for (const file of [
    "projects.html", "assets/projects-page.mjs", "assets/project-cards.mjs", "assets/projects-data.mjs",
    "assets/company-theme.css", "assets/extended-theme.css",
    "documentation/sa-system-map.html", "documentation/sa-architecture.html",
    "documentation/sa-project-lifecycle.html", "documentation/sa-infrastructure.html",
    "documentation/sa-integration-status.html"
  ]) assert.equal(fs.existsSync(path.join(root, file)), true, file);
  const html = fs.readFileSync(path.join(root, "projects.html"), "utf8");
  assert.match(html, /id="portfolio-search"/);
  assert.match(html, /data-portfolio-filter="official"/);
  assert.match(html, /data-portfolio-filter="all"/);
});

test("all 82 projects receive unique generated artwork and compact descriptions", () => {
  const artwork = data.projects.map(projectArtworkPath);
  assert.equal(artwork.length, 82);
  assert.equal(new Set(artwork).size, 82);
  assert.ok(artwork.every((source) => source.startsWith("data:image/svg+xml;charset=utf-8,")));
  for (const project of data.projects) {
    assert.ok(shortDescription(project.description, 86).length <= 86);
    assert.ok(shortDescription(project.description, 86).length > 0);
  }
});

test("full portfolio uses 10-card pages, expandable full descriptions and pagination", () => {
  const page = fs.readFileSync(path.join(root, "assets/projects-page.mjs"), "utf8");
  const cards = fs.readFileSync(path.join(root, "assets/project-cards.mjs"), "utf8");
  const html = fs.readFileSync(path.join(root, "projects.html"), "utf8");
  assert.match(page, /PAGE_SIZE\s*=\s*10/);
  assert.match(cards, /node\("details"/);
  assert.match(cards, /project-card-artwork/);
  assert.match(cards, /project-card-full-description/);
  assert.match(page, /portfolio-pagination/);
  assert.match(html, /id="portfolio-pagination"/);
  assert.match(html, /data-portfolio-filter="all"/);
});

test("homepage selects nine featured projects and links to all company projects", () => {
  const app = fs.readFileSync(path.join(root, "assets/site-app.mjs"), "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(app, /FEATURED_PROJECT_IDS/);
  assert.match(app, /FEATURED_PROJECT_IDS[\s\S]*?slice\(0, 9\)/);
  assert.match(html, /id="featured-project-grid"/);
  assert.match(html, /id="all-company-projects"/);
});

test("project directory reserves its first page before asynchronous data arrives", () => {
  const html = fs.readFileSync(path.join(root, "projects.html"), "utf8");
  const page = fs.readFileSync(path.join(root, "assets/projects-page.mjs"), "utf8");
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(html, /id="portfolio-results"[^>]*aria-busy="true"/);
  assert.match(html, /class="portfolio-group portfolio-loading-group"/);
  assert.equal((html.match(/project-card-skeleton/g) || []).length, 10,
    "the loading grid should reserve all ten first-page cards");
  assert.match(page, /root\.setAttribute\(["']aria-busy["'],\s*["']false["']\)/);
  assert.match(css, /\.portfolio-grid \.project-card-preview\{[^}]*height:185px/);
  assert.match(css, /\.project-card-skeleton/);
});

test("project directory reserves its first page before asynchronous data arrives", () => {
  const html = fs.readFileSync(path.join(root, "projects.html"), "utf8");
  const page = fs.readFileSync(path.join(root, "assets/projects-page.mjs"), "utf8");
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(html, /id="portfolio-results"[^>]*aria-busy="true"/);
  assert.match(html, /class="portfolio-group portfolio-loading-group"/);
  assert.equal((html.match(/class="project-card project-card-skeleton"/g) || []).length, 10,
    "the loading grid should reserve all ten first-page cards");
  assert.match(page, /root\.setAttribute\(["']aria-busy["'],\s*["']false["']\)/);
  assert.match(css, /\.portfolio-grid \.project-card-preview\{[\s\S]*?height:185px/);
  assert.match(css, /\.project-card-skeleton/);
});
