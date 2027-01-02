import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pages = [
  "index.html", "projects.html", "releases.html",
  "products/spine-animator.html", "products/symbiotyc-cloud.html",
  "documentation/index.html", "documentation/sa-system-map.html",
  "documentation/sa-architecture.html", "documentation/sa-project-lifecycle.html",
  "documentation/sa-infrastructure.html", "documentation/sa-integration-status.html"
];

test("company pages use the shared responsive dark design system", () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const href = page.includes("/") ? "../assets/company-theme.css" : "./assets/company-theme.css";
    assert.ok(html.includes(href), page + " must load the shared design system");
  }
  const base = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  const extended = fs.readFileSync(path.join(root, "assets/extended-theme.css"), "utf8");
  assert.match(base, /extended-theme\.css/);
  assert.match(base, /color-scheme:\s*dark/);
  assert.match(base, /prefers-reduced-motion/);
  assert.match(extended, /portfolio-item/);
  assert.match(extended, /doc-flow/);
});

test("supplied logo master is used without a footer circle", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  const i18n = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  assert.match(css, /\.brand-symbol\s*\{[^}]*filter:\s*invert\(1\)/);
  assert.match(css, /\.footer-logo\{/);
  assert.match(css, /\.footer-symbol\{display:contents/i);
  assert.match(i18n, /className = "footer-logo"/);
});

test("keyboard focus indicators remain visible on the dark theme", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px solid #8fb0ff!important/i);
  assert.match(css, /\.language-switcher:focus-visible\s*\{[^}]*outline:\s*2px solid #8fb0ff!important/i);
});


test("all public HTML pages load the shared dark company theme", () => {
  function collectHtml(directory = root, relative = "") {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      if (entry.name.startsWith(".") || entry.name === "node_modules") return [];
      const full = path.join(directory, entry.name);
      const name = relative ? relative + "/" + entry.name : entry.name;
      if (entry.isDirectory()) return collectHtml(full, name);
      return entry.isFile() && entry.name.endsWith(".html") ? [name] : [];
    }).sort();
  }

  const htmlPages = collectHtml();
  assert.ok(htmlPages.length >= 28, "theme audit must cover the complete public site");
  for (const page of htmlPages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const href = page.includes("/") ? "../assets/company-theme.css" : "./assets/company-theme.css";
    assert.ok(html.includes(href), page + " must load the shared theme");
  }

  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.ok(css.includes("html,body{background:#080808!important;color:#f4f4f2!important}"));
});


test("hero artwork remains visible beneath its transparent frame overlay", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.ok(css.includes(".hero-art-panel:after{background:transparent!important;border-color:#30302c!important}"));
  assert.ok(css.includes("#featured-project-grid{background:#080808!important;border-color:#252523!important}"));
});


test("legacy product and documentation components receive dark surfaces", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.ok(css.includes(".tabsbar,.tabs{"));
  assert.ok(css.includes(".interface,.card{"));
  assert.ok(css.includes(".doc-flow-step{"));
  assert.ok(css.includes("main h1,main h2,main h3,main h4{color:#f4f4f2!important}"));
});


test("legacy product section headings maintain high contrast", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.ok(css.includes("main .section h2,main .section h3{color:#f4f4f2!important}"));
});

test("tablet headers preserve every navigation link without horizontal overflow", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /@media\(max-width:820px\) and \(min-width:651px\)/);
  assert.match(css, /header \.bar,header \.topbar-in\{gap:12px!important\}/);
  assert.match(css, /header \.nav\{gap:12px!important;min-width:0\}/);
  assert.match(css, /header \.github,header \.github-link,header \.org\{display:none!important\}/);
});

test("long source references wrap inside narrow documentation layouts", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /main \.ref code\{overflow-wrap:anywhere;word-break:break-word\}/);
});

test("legacy documentation breadcrumbs and lists maintain dark-theme contrast", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /main \.crumb a\{color:#b8b8b2!important\}/);
  assert.match(css, /main \.steps,main \.hero p,main \.ref\{color:#b8b8b2!important\}/);
});


test("legacy documentation pages collapse header navigation and wrap long mobile headings", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /@media\(max-width:450px\)\{[\s\S]*?header \.nav\{display:none!important\}/);
  assert.match(css, /main \.hero h1\{white-space:normal!important;overflow-wrap:anywhere!important/);
});


test("documentation hero copy meets dark-theme contrast requirements", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /main \.page-hero p\{color:#b8b8b2!important\}/);
});

test("legacy documentation paragraphs and lists use accessible dark-theme text", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /main p,main li,main td,main \.doc-list,main \.doc-steps,main \.lifecycle-index\{\s*color:#b8b8b2!important;/);
});


test("wide documentation tables scroll inside their wrapper on narrow screens", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /main \.doc-table-wrap\{[\s\S]*?overflow-x:auto/);
  assert.match(css, /main \.doc-table\{min-width:640px\}/);
});


test("mobile documentation layout clips page overflow while tables scroll locally", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.match(css, /@media\(max-width:820px\)\{[\s\S]*?main\.main\{overflow-x:clip!important\}/);
  assert.match(css, /main\.main \.doc-table-wrap\{box-sizing:border-box;max-width:100%!important;overflow-x:auto!important\}/);
});


test("panel and release panel headings maintain dark-theme contrast", () => {
  const css = fs.readFileSync(path.join(root, "assets/company-theme.css"), "utf8");
  assert.ok(css.includes("main .panel h2,main .panel-head h2,main .note h2{color:#f4f4f2!important}"));
});
