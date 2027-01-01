import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteOrigin = "https://symbiotyc.net";

function htmlFiles(directory = root, relative = "") {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".") || entry.name === "node_modules") return [];
    const full = path.join(directory, entry.name);
    const name = relative ? relative + "/" + entry.name : entry.name;
    if (entry.isDirectory()) return htmlFiles(full, name);
    return entry.isFile() && entry.name.endsWith(".html") ? [name] : [];
  }).sort();
}

function metaContent(html, name, attribute = "name") {
  const escaped = name.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp("<meta\\s+" + attribute + "=[\\"']" + escaped + "[\\"'][^>]*content=[\\"']([^\\"']*)[\\"']", "i"))
    || html.match(new RegExp("<meta\\s+content=[\\"']([^\\"']*)[\\"'][^>]*" + attribute + "=[\\"']" + escaped + "[\\"']", "i"));
  return match?.[1] || "";
}

test("every public page has unique canonical and share metadata", () => {
  const pages = htmlFiles();
  const canonicals = [];
  assert.ok(pages.length >= 25, "audit should cover the complete public site");
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const title = html.match(/<title>\s*([^<]+?)\s*<\/title>/i)?.[1];
    const description = metaContent(html, "description");
    const canonical = html.match(/<link\\s+rel=["']canonical["']\\s+href=["']([^"']+)["']/i)?.[1]
      || html.match(/<link\\s+href=["']([^"']+)["']\\s+rel=["']canonical["']/i)?.[1];
    const ogTitle = metaContent(html, "og:title", "property");
    const ogDescription = metaContent(html, "og:description", "property");
    const ogUrl = metaContent(html, "og:url", "property");
    assert.ok(title, page + " must have a page title");
    assert.ok(description.length >= 50, page + " must have a useful meta description");
    assert.ok(canonical, page + " must have a canonical URL");
    assert.ok(ogTitle, page + " must have Open Graph title");
    assert.ok(ogDescription, page + " must have Open Graph description");
    assert.ok(ogUrl, page + " must have Open Graph URL");
    assert.equal(canonical, ogUrl, page + " canonical and Open Graph URL must match");
    assert.ok(canonical.startsWith(siteOrigin + "/"), page + " canonical must use HTTPS on the primary domain");
    canonicals.push(canonical);
  }
  assert.equal(new Set(canonicals).size, canonicals.length, "every public page must have a unique canonical URL");
});

test("robots and XML sitemap cover every public HTML page", () => {
  const pages = htmlFiles();
  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  const robots = fs.readFileSync(path.join(root, "robots.txt"), "utf8");
  assert.match(robots, /^User-agent: \\*$/m);
  assert.match(robots, /^Sitemap: https:\\/\\/symbiotyc\\.net\\/sitemap\\.xml$/m);
  assert.match(sitemap, /<urlset[^>]+xmlns=["']http:\\/\\/www\\.sitemaps\\.org\\/schemas\\/sitemap\\/0\\.9["']/);
  for (const page of pages) {
    const pathUrl = page === "index.html" ? "/" : "/" + page;
    assert.ok(sitemap.includes("<loc>" + siteOrigin + pathUrl + "</loc>"), page + " must be listed in sitemap.xml");
  }
});
