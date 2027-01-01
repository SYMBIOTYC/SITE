import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workflow = fs.readFileSync(path.join(root, ".github/workflows/pages.yml"), "utf8");

test("Pages deployment runs Playwright smoke checks before publishing", () => {
  assert.match(workflow, /Install Playwright browsers/);
  assert.match(workflow, /Start static site server/);
  assert.match(workflow, /Run browser smoke tests/);
  assert.match(workflow, /python tests\/browser_smoke\.py/);
  assert.match(workflow, /Upload browser screenshots/);
});

test("browser smoke suite covers homepage, catalogue, locale, 404 and mobile layout", () => {
  const script = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.match(script, /#featured-project-grid/);
  assert.match(script, /\.project-card/);
  assert.match(script, /#portfolio-search/);
  assert.match(script, /data-portfolio-filter/);
  assert.match(script, /#portfolio-pagination/);
  assert.match(script, /#site-language/);
  assert.match(script, /404\.html/);
  assert.match(script, /pageerror/);
  assert.match(script, /set_viewport_size/);
});
