const RELEASE_CHANNELS = new Set(["stable", "beta"]);
const ROADMAP_STATUSES = ["IN_PROGRESS", "IN_REVIEW", "PLANNED", "RELEASED"];

export function isValidRelease(release) {
  if (!release || typeof release !== "object") return false;
  const validUrl = release.url == null || (
    typeof release.url === "string" &&
    (() => { try { return new URL(release.url).protocol === "https:"; } catch { return false; } })()
  );
  return Boolean(
    typeof release.id === "string" && /^[a-z0-9-]+@[0-9A-Za-z.+-]+$/.test(release.id) &&
    typeof release.product === "string" && release.product.trim() &&
    typeof release.productSlug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(release.productSlug) &&
    typeof release.version === "string" && /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(release.version) &&
    typeof release.title === "string" && release.title.trim() &&
    typeof release.summary === "string" && release.summary.trim() &&
    typeof release.notes === "string" &&
    typeof release.publishedAt === "string" && Number.isFinite(Date.parse(release.publishedAt)) &&
    RELEASE_CHANNELS.has(release.channel) && validUrl
  );
}

export function sortReleases(releases) {
  return [...releases].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export function isValidRoadmapItem(item) {
  return Boolean(
    item && typeof item.id === "string" &&
    typeof item.title === "string" && item.title.trim() &&
    typeof item.description === "string" && item.description.trim() &&
    typeof item.area === "string" && item.area.trim() &&
    ROADMAP_STATUSES.includes(item.status)
  );
}

export function groupRoadmap(items) {
  return ROADMAP_STATUSES.map((status) => ({
    status,
    items: items.filter((item) => isValidRoadmapItem(item) && item.status === status),
  })).filter((group) => group.items.length > 0);
}


const PRODUCT_CATEGORIES = new Set(["AI animation","Animation tools","AI & media pipeline","Animation delivery","Engineering infrastructure","Cloud platform","Developer infrastructure"]);
export function isValidProduct(product) {
  return Boolean(
    product && typeof product === "object" &&
    typeof product.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug) &&
    typeof product.name === "string" && product.name.trim() &&
    PRODUCT_CATEGORIES.has(product.category) &&
    typeof product.tagline === "string" && product.tagline.trim() &&
    typeof product.summary === "string" && product.summary.trim() &&
    typeof product.description === "string" && product.description.trim() &&
    typeof product.publicUrl === "string" && product.publicUrl.startsWith("https://") &&
    typeof product.repoUrl === "string" && product.repoUrl.startsWith("https://") &&
    typeof product.docPath === "string" && /^[a-z0-9-]+\\.html$/.test(product.docPath) &&
    Array.isArray(product.interfaces) && product.interfaces.length > 0 &&
    Array.isArray(product.capabilities) && product.capabilities.length > 0 &&
    Array.isArray(product.boundaries) && product.boundaries.length > 0
  );
}

export function filterReleases(releases, productSlug = "all") {
  const valid = Array.isArray(releases) ? releases.filter(isValidRelease) : [];
  return sortReleases(productSlug === "all" ? valid : valid.filter((release) => release.productSlug === productSlug));
}
