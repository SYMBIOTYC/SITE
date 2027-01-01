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

function attribute(tag, name) {
  const safeName = name.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&");
  const doubleQuoted = tag.match(new RegExp(`${safeName}\\\\s*=\\\\s*"([^"]*)"`, "i"));
  const singleQuoted = tag.match(new RegExp(`${safeName}\\\\s*=\\\\s*'([^']*)'`, "i"));
  return doubleQuoted?.[1] ?? singleQuoted?.[1] ?? "";
}

function findMeta(html, key, value) {
  return (html.match(/<meta\b[^>]*>/gi) || [])
    .find((tag) => attribute(tag, key) === value);
}

function findLink(html, key, value) {
  return (html.match(/<link\b[^>]*>/gi) || [])
    .find((tag) => attribute(tag, key) === value);
}

test("every public page has unique canonical and share metadata", () => {
  const pages = htmlFiles();
  const canonicals = [];
  assert.ok(pages.length >= 25, "audit should cover the complete public site");
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const title = html.match(/<title>\s*([^<]+?)\s*<\/title>/i)?.[1]?.trim();
    const description = attribute(findMeta(html, "name", "description") || "", "content");
    const canonical = attribute(findLink(html, "rel", "canonical") || "", "href");
    const ogTitle = attribute(findMeta(html, "property", "og:title") || "", "content");
    const ogDescription = attribute(findMeta(html, "property", "og:description") || "", "content");
    const ogUrl = attribute(findMeta(html, "property", "og:url") || "", "content");
    assert.ok(title, page + " must have a page title");
    assert.ok(description.length >= 50, page + " must have a useful meta description");
    assert.ok(canonical, page + " must have a canonical URL");
    assert.ok(ogTitle, page + " must have an Open Graph title");
    assert.ok(ogDescription, page + " must have an Open Graph description");
    assert.ok(ogUrl, page + " must have an Open Graph URL");
    assert.equal(ogTitle, title, page + " Open Graph title must match the page title");
    assert.equal(ogDescription, description, page + " Open Graph description must match the meta description");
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
  assert.ok(robots.includes("User-agent: *"));
  assert.ok(robots.includes("Sitemap: https://symbiotyc.net/sitemap.xml"));
  assert.ok(sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'));
  for (const page of pages) {
    const pathUrl = page === "index.html" ? "/" : "/" + page;
    assert.ok(sitemap.includes("<loc>" + siteOrigin + pathUrl + "</loc>"), page + " must be listed in sitemap.xml");
  }
});
