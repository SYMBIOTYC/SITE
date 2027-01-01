import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export function createReleaseRecord(input, existing = [], publishedAt = new Date().toISOString(), products = null) {
  const productSlug = String(input.productSlug ?? "").trim().toLowerCase();
  const productRecord = Array.isArray(products) ? products.find((item) => item.slug === productSlug) : null;
  if (Array.isArray(products) && !productRecord) throw new Error("Unknown product slug: " + productSlug);
  const product = productRecord?.name ?? String(input.product ?? "").trim();
  const version = String(input.version ?? "").trim().replace(/^v/, "");
  const channel = String(input.channel ?? "stable").trim().toLowerCase();
  const title = String(input.title ?? "").trim();
  const summary = String(input.summary ?? "").trim();
  const notes = String(input.notes ?? "").trim();
  const url = String(input.url ?? "").trim();

  if (!product) throw new Error("Product name is required.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(productSlug)) throw new Error("Product slug must use lowercase letters, numbers and hyphens.");
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error("Version must use semantic versioning (for example 1.2.3).");
  if (!["stable", "beta"].includes(channel)) throw new Error("Channel must be stable or beta.");
  if (title.length < 5 || title.length > 120) throw new Error("Release title must contain 5–120 characters.");
  if (summary.length < 10 || summary.length > 240) throw new Error("Release summary must contain 10–240 characters.");
  if (notes.length < 10) throw new Error("Release notes must contain at least 10 characters.");
  if (url) {
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error("Release URL must be a valid HTTPS URL."); }
    if (parsed.protocol !== "https:") throw new Error("Release URL must use HTTPS.");
  }
  if (!Number.isFinite(Date.parse(publishedAt))) throw new Error("Publication timestamp is invalid.");

  const id = productSlug + "@" + version;
  if (existing.some((release) => release.id === id)) throw new Error("Release " + id + " already exists.");
  return { id, product, productSlug, version, channel, title, summary, notes, publishedAt, url: url || null };
}

export function main(env = process.env) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const releasePath = path.join(root, "data", "releases.json");
  const data = JSON.parse(fs.readFileSync(releasePath, "utf8"));
  if (!Array.isArray(data.releases)) throw new Error("data/releases.json must contain a releases array.");

  const productsPath = path.join(root, "data", "products.json");
  const productCatalog = JSON.parse(fs.readFileSync(productsPath, "utf8"));
  if (!Array.isArray(productCatalog.products)) throw new Error("data/products.json must contain a products array.");

  const release = createReleaseRecord({
    productSlug: env.RELEASE_PRODUCT_SLUG,
    version: env.RELEASE_VERSION,
    channel: env.RELEASE_CHANNEL,
    title: env.RELEASE_TITLE,
    summary: env.RELEASE_SUMMARY,
    notes: env.RELEASE_NOTES,
    url: env.RELEASE_URL,
  }, data.releases, new Date().toISOString(), productCatalog.products);

  data.releases.unshift(release);
  data.releases.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const temporaryPath = releasePath + ".tmp";
  fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  fs.renameSync(temporaryPath, releasePath);
  process.stdout.write("Prepared website release " + release.id + "\n");
  return release;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    process.stderr.write("Release publishing failed: " + error.message + "\n");
    process.exitCode = 1;
  }
}
