import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workflow = fs.readFileSync(path.join(root, ".github/workflows/pages.yml"), "utf8");
const script = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");

test("Pages deployment runs Playwright smoke checks before publishing", () => {
  assert.match(workflow, /Install Playwright browsers/);
  assert.match(workflow, /Start static site server/);
  assert.match(workflow, /Run browser smoke tests/);
  assert.match(workflow, /python tests\/browser_smoke\.py/);
  assert.match(workflow, /Upload browser screenshots/);
});

test("Pages pull requests run validation without deploying production", () => {
  assert.match(workflow, /pull_request:\s*\n\s*branches:\s*\[main\]/);
  assert.match(workflow, /jobs:\s*\n\s*validate:/);
  assert.match(workflow, /deploy:[\s\S]*?needs:\s*validate/);
  assert.match(workflow, /deploy:[\s\S]*?if:\s*github\.event_name != 'pull_request'/);
  assert.match(workflow, /deploy:[\s\S]*?github\.ref == 'refs\/heads\/main'/);
});

test("Pages validation and deployment use distinct permissions and concurrency groups", () => {
  assert.match(workflow, /group:\s*pages-\$\{\{ github\.event\.pull_request\.number \|\| github\.ref \}\}/);
  assert.match(workflow, /validate:[\s\S]*?runs-on:\s*ubuntu-latest/);
  assert.match(workflow, /deploy:[\s\S]*?permissions:[\s\S]*?pages:\s*write[\s\S]*?id-token:\s*write/);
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

test("Pages workflow uses one Playwright setup and one browser smoke run", () => {
  assert.equal((workflow.match(/- name: Setup Python/g) || []).length, 1);
  assert.equal((workflow.match(/- name: Install Playwright browsers/g) || []).length, 1);
  assert.equal((workflow.match(/- name: Start static site server/g) || []).length, 1);
  assert.equal((workflow.match(/- name: Run browser smoke tests/g) || []).length, 1);
  assert.equal((workflow.match(/- name: Upload browser screenshots/g) || []).length, 1);
});

test("browser screenshot output matches the upload artifact directory", () => {
  assert.match(workflow, /SYMBIOTYC_SCREENSHOT_DIR:\s*\$\{\{ runner\.temp \}\}\/symbiotyc-browser-smoke/);
  assert.match(workflow, /path:\s*\$\{\{ runner\.temp \}\}\/symbiotyc-browser-smoke\//);
});


test("browser smoke suite audits every public page and checks internal HTML links", () => {
  const script = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(script.includes("def audit_all_public_pages(page, runtime_errors"));
  assert.ok(script.includes('Path(".").rglob("*.html")'));
  assert.ok(script.includes("company-theme.css"));
  assert.ok(script.includes("Broken internal HTML links"));
  assert.ok(script.includes("documentation/sa-system-map.html"));
  assert.ok(script.includes("products/symbiotyc-cloud.html"));
});

test("404 browser locale checks wait for asynchronous dictionary application", () => {
  const script = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.match(script, /document\.documentElement\.lang === 'uk'/);
  assert.match(script, /document\.documentElement\.lang === 'en'/);
  assert.match(script, /document\.documentElement\.lang === 'ru'/);
  assert.match(script, /page\.wait_for_function/);
});


test("browser smoke suite audits accessible controls, images, landmarks and IDs", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  for (const token of [
    "missingImageAlt",
    "unnamedControls",
    "duplicateIds",
    "blankLinksWithoutNoopener",
    "positiveTabindex",
    "mainLandmarks"
  ]) assert.ok(browser.includes(token), "browser audit must check " + token);
});

test("browser smoke suite checks keyboard focus and internal anchor targets", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("focus-visible"));
  assert.ok(browser.includes("local_html_fragments"));
  assert.ok(browser.includes("Broken internal anchor links"));
});

test("all public pages are checked at mobile, narrow and tablet widths", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.match(browser, /responsiveViewports = \(320, 390, 650, 768\)/);
  assert.ok(browser.includes("for width in responsiveViewports"));
  assert.ok(browser.includes("mobileOverflow.append"));
  assert.match(browser, /document\.documentElement\.scrollWidth/);
  assert.match(browser, /page\.set_viewport_size\(\{"width": 1440/);
});

test("browser smoke suite checks internal anchor targets against loaded page IDs", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("anchor_ids_by_path"));
  assert.ok(browser.includes("unquote(target.fragment)"));
  assert.ok(browser.includes("Broken internal anchor links"));
  assert.ok(!browser.includes("page.goto(href, wait_until=\"networkidle\")"));
});


test("keyboard skip navigation is exercised on every public HTML route", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("must reveal the skip link as the first keyboard stop"));
  assert.ok(browser.includes("skip_state"));
  assert.ok(browser.includes("document.activeElement?.tagName === 'MAIN'"));
  assert.ok(browser.includes("Перейти до основного вмісту"));
});

test("the selected locale translates skip navigation and landmark names", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("nav[aria-label='Головне меню']"));
  assert.ok(browser.includes("Skip navigation must be translated"));
});


test("browser audit enforces WCAG text contrast and interactive target sizing", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  for (const token of ["contrastRatio", "contrastFailures", "minimumTargetSize", "smallTargets"]) {
    assert.ok(browser.includes(token), "browser audit must check " + token);
  }
});

test("browser audit checks mobile overflow at narrow and standard phone widths on every page", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  for (const token of ["responsiveViewports", "mobileOverflow", "document.documentElement.scrollWidth"]) {
    assert.ok(browser.includes(token), "responsive audit must check " + token);
  }
});

test("mobile menu browser checks cover open, Escape, route selection and focus return", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("def expect_mobile_navigation"));
  assert.ok(browser.includes("aria-expanded"));
  assert.ok(browser.includes("page.keyboard.press(\"Escape\")"));
  assert.ok(browser.includes("mobile-nav-open"));
  assert.ok(browser.includes("return focus to the menu toggle"));
});


test("browser smoke suite records mobile performance metrics and enforces a transfer budget", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  for (const token of [
    "def audit_page_performance(",
    "performance-report.json",
    "firstContentfulPaintMs",
    "largestContentfulPaintMs",
    "cumulativeLayoutShift",
    "syntheticInteractionMaxMs",
    "transferBudgetBytes",
    "translationRequests"
  ]) assert.ok(browser.includes(token), "performance audit must report " + token);
});


test("performance lab covers four mobile routes and separates transfer, paint and Event Timing metrics", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  for (const token of [
    "PERFORMANCE_ROUTES",
    '"width": 390',
    "navigationTransferBytes",
    "eventTimingMaxMs",
    "scriptTransferBytes",
    "stylesheetTransferBytes",
    "imageTransferBytes",
    "performance_pages",
    "fieldCruxAvailable"
  ]) assert.ok(browser.includes(token), "mobile performance report must include " + token);
});

test("browser audit checks every referenced local image, stylesheet, script and site icon", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("local_assets"));
  assert.ok(browser.includes("Broken local assets"));
  assert.ok(browser.includes("link[rel='manifest']"));
  assert.ok(browser.includes("link[rel='icon']"));
});

test("mobile performance evaluator uses valid resource extension and locale path regexes", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes(String.raw`/\.(?:m?js)$/i`));
  assert.ok(browser.includes(String.raw`/\.css$/i`));
  assert.ok(browser.includes(String.raw`/\/data\/translations\/[^/]+\.json$/i`));
  assert.ok(!browser.includes(String.raw`/\\/data\\/translations`));
});

test("performance routes are measured once before the interactive smoke suite", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  const main = browser.slice(browser.indexOf("def main()"));
  assert.match(main, /performance_pages = \[[\s\S]*?audit_page_performance\(browser, route\)/);
  assert.doesNotMatch(main, /audit_mobile_performance\(page\)/);
});


test("Cloud Runners browser admission flow is covered by a mocked closed Broker", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("def expect_browser_session_admission(page)"));
  assert.ok(browser.includes("page.route(\"https://api.symbiotyc.net/v1/browser-sessions\", broker_mock)"));
  assert.ok(browser.includes("session_creation_disabled"));
  assert.ok(browser.includes('"createdAt": "2027-01-02T08:45:00.000Z"'));
  assert.ok(browser.includes('"expiresAt": "2027-01-02T09:15:00.000Z"'));
  assert.ok(browser.includes("Session request accepted."));
  assert.ok(browser.includes("expect_browser_session_admission(page)"));
});

test("local Playwright may use an explicitly supplied browser without changing CI defaults", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  assert.ok(browser.includes("PLAYWRIGHT_CHROMIUM_EXECUTABLE"));
  assert.ok(browser.includes("playwright.chromium.launch(**launch_options)"));
  assert.ok(browser.includes("launch_options = {\"headless\": True}"));
});


test("public-page browser audit waits for document load and explicit i18n readiness, not network idle", () => {
  const browser = fs.readFileSync(path.join(root, "tests/browser_smoke.py"), "utf8");
  const start = browser.indexOf("def audit_all_public_pages(");
  const end = browser.indexOf("def expect_mobile_navigation(", start);
  assert.ok(start >= 0 && end > start, "public page audit function must exist");
  const audit = browser.slice(start, end);
  assert.ok(audit.includes('wait_until="load"'));
  assert.ok(audit.includes("document.querySelector('.skip-link') && document.querySelector('#site-language')"));
  assert.ok(!audit.includes('wait_until="networkidle"'));
});
