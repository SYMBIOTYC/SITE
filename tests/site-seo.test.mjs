import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://symbiotyc.net";

function htmlFiles(directory = root, relative = "") {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".") || entry.name === "node_modules") return [];
    const full = path.join(directory, entry.name);
    const name = relative ? relative + "/" + entry.name : entry.name;
    if (entry.isDirectory()) return htmlFiles(full, name);
    return entry.isFile() && entry.name.endsWith(".html") && name !== "404.html" ? [name] : [];
  }).sort();
}

function attribute(tag, name) {
  for (const match of tag.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    if (match[1].toLowerCase() === name) return match[2] ?? match[3] ?? "";
  }
  return "";
}

function indexableHtmlFiles() {
  return htmlFiles().filter((page) => {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    return !/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);
  });
}

function findTag(html, tagName, key, value) {
  const tags = tagName === "meta"
    ? (html.match(/<meta\b[^>]*>/gi) || [])
    : (html.match(/<link\b[^>]*>/gi) || []);
  return tags.find((tag) => attribute(tag, key) === value);
}

test("every public page has unique canonical and share metadata", () => {
  const pages = indexableHtmlFiles();
  const canonicals = [];
  assert.ok(pages.length >= 25, "audit should cover the complete public site");
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const title = html.match(/<title>\s*([^<]+?)\s*<\/title>/i)?.[1]?.trim();
    const description = attribute(findTag(html, "meta", "name", "description") || "", "content");
    const canonical = attribute(findTag(html, "link", "rel", "canonical") || "", "href");
    const ogTitle = attribute(findTag(html, "meta", "property", "og:title") || "", "content");
    const ogDescription = attribute(findTag(html, "meta", "property", "og:description") || "", "content");
    const ogUrl = attribute(findTag(html, "meta", "property", "og:url") || "", "content");
    const theme = attribute(findTag(html, "meta", "name", "theme-color") || "", "content");
    assert.ok(title, page + " must have a page title");
    assert.ok(description.length >= 50, page + " must have a useful meta description");
    assert.ok(canonical, page + " must have a canonical URL");
    assert.ok(ogTitle, page + " must have an Open Graph title");
    assert.ok(ogDescription, page + " must have an Open Graph description");
    assert.ok(ogUrl, page + " must have an Open Graph URL");
    assert.equal(theme, "#080808", page + " browser chrome must match the dark theme");
    assert.equal(ogTitle, title, page + " Open Graph title must match the page title");
    assert.equal(ogDescription, description, page + " Open Graph description must match the meta description");
    assert.equal(canonical, ogUrl, page + " canonical and Open Graph URL must match");
    assert.ok(canonical.startsWith(origin + "/"), page + " canonical must use HTTPS on the primary domain");
    canonicals.push(canonical);
  }
  assert.equal(new Set(canonicals).size, canonicals.length, "every public page must have a unique canonical URL");
});

test("robots and XML sitemap cover every public HTML page", () => {
  const pages = indexableHtmlFiles();
  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  const robots = fs.readFileSync(path.join(root, "robots.txt"), "utf8");
  assert.ok(robots.includes("User-agent: *"));
  assert.ok(robots.includes("Allow: /"));
  assert.ok(robots.includes("Sitemap: https://symbiotyc.net/sitemap.xml"));
  assert.ok(sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'));
  for (const page of pages) {
    const pathUrl = page === "index.html" ? "/" : "/" + page;
    assert.ok(sitemap.includes("<loc>" + origin + pathUrl + "</loc>"), page + " must be listed in sitemap.xml");
  }
});


test("homepage exposes valid Schema.org organization metadata", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const openingTag = '<script type="application/ld+json">';
  const start = html.indexOf(openingTag);
  assert.notEqual(start, -1, "homepage must expose JSON-LD structured data");
  const contentStart = start + openingTag.length;
  const end = html.indexOf("</script>", contentStart);
  assert.notEqual(end, -1, "JSON-LD script must be closed");
  const organization = JSON.parse(html.slice(contentStart, end).trim());
  assert.equal(organization["@context"], "https://schema.org");
  assert.equal(organization["@type"], "Organization");
  assert.equal(organization.name, "SYMBIOTYC");
  assert.equal(organization.url, origin + "/");
  assert.equal(organization.logo, origin + "/assets/logo-symbiotyc-black.webp");
  assert.equal(organization.email, "contact@symbiotyc.net");
  assert.deepEqual(organization.sameAs, ["https://github.com/SYMBIOTYC"]);
});

test("every public page advertises the shared favicon, web manifest and touch icon", () => {
  for (const page of htmlFiles()) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    assert.match(html, /<link rel=["']icon["'] type=["']image\/svg\+xml["'] href=["']\/favicon\.svg["']/i, page + " must load the shared SVG favicon");
    assert.match(html, /<link rel=["']manifest["'] href=["']\/site\.webmanifest["']/i, page + " must load the web app manifest");
    assert.match(html, /<link rel=["']apple-touch-icon["'] href=["']\/assets\/logo-symbiotyc-white\.png["']/i, page + " must expose the supplied touch icon");
  }
});

test("favicon and web manifest use the company dark identity and valid icon resources", () => {
  const faviconPath = path.join(root, "favicon.svg");
  const manifestPath = path.join(root, "site.webmanifest");
  assert.ok(fs.existsSync(faviconPath), "a root SVG favicon must exist");
  assert.ok(fs.existsSync(manifestPath), "a root web manifest must exist");
  const favicon = fs.readFileSync(faviconPath, "utf8");
  assert.match(favicon, /<svg[^>]*viewBox=["']0 0 64 64["']/);
  assert.match(favicon, /fill=["']#080808["']/i);
  assert.match(favicon, /logo-symbiotyc-white\.png/);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.name, "SYMBIOTYC");
  assert.equal(manifest.short_name, "SYMBIOTYC");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#080808");
  assert.equal(manifest.background_color, "#080808");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0);
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(root, icon.src.replace(/^\//, ""))), icon.src + " must exist");
  }
});
