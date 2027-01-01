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
