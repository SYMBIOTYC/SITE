import { applyTranslations, getIntlLocale, i18nReady } from "./i18n.mjs";
import { groupRoadmap, isValidRoadmapItem, isValidRelease, sortReleases } from "./site-data.mjs";
import { shortDescription } from "./projects-data.mjs";
import { createProjectCard } from "./project-cards.mjs";

export const FEATURED_PROJECT_IDS = [
  "spineanimator/spineanimator.github.io",
  "spineanimator/spine-web-source",
  "spineanimator/spine-resize",
  "spineanimator/sa-marge",
  "spineanimator/spine-link-project-export",
  "symbiotyc/symbiotyc-cloud",
  "symbiotyc/cloud-compute",
  "symbiotyc/worker-registry",
  "symbiotyc/windows-pc",
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDate(value) {
  return new Intl.DateTimeFormat(getIntlLocale(), {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC"
  }).format(new Date(value));
}

function renderLatestRelease(releases) {
  const target = document.querySelector("#latest-release");
  if (!target) return;
  target.replaceChildren();
  const latest = releases[0];
  target.append(element("span", "eyebrow", "LATEST RELEASE"));
  if (!latest) {
    target.append(element("h2", "", "Coming soon"));
    target.append(element("p", "muted", "Release notes and versions."));
    return;
  }
  target.append(element("h2", "", latest.product + " " + latest.version));
  target.append(element("p", "latest-title", latest.title));
  target.append(element("p", "muted", shortDescription(latest.summary, 65)));
  target.append(element("span", "release-date", formatDate(latest.publishedAt)));
}

function renderReleases(data) {
  const releases = Array.isArray(data?.releases)
    ? sortReleases(data.releases.filter(isValidRelease))
    : [];
  const list = document.querySelector("#release-list");
  const empty = document.querySelector("#release-empty");
  if (!list) return;
  list.replaceChildren();
  if (empty) empty.hidden = releases.length > 0;

  for (const release of releases.slice(0, 2)) {
    const article = element("article", "release-row");
    const body = element("div", "release-body");
    body.append(element("div", "release-meta", release.product + " · " + release.version + " · " + formatDate(release.publishedAt)));
    body.append(element("h3", "", release.title));
    body.append(element("p", "", shortDescription(release.summary, 72)));
    const notes = element("a", "text-link", "Read release ↗");
    notes.href = "./releases.html";
    body.append(notes);
    article.append(element("span", "release-marker", "↗"), body);
    list.append(article);
  }
  renderLatestRelease(releases);
  applyTranslations();
}

function renderRoadmap(data) {
  const target = document.querySelector("#roadmap-board");
  if (!target) return;
  const items = Array.isArray(data?.items) ? data.items.filter(isValidRoadmapItem).slice(0, 2) : [];
  const groups = groupRoadmap(items);
  target.replaceChildren();
  for (const group of groups) {
    const column = element("section", "roadmap-column");
    const header = element("div", "roadmap-column-head");
    header.append(element("h3", "", group.status.replaceAll("_", " ")));
    header.append(element("span", "roadmap-total", String(group.items.length)));
    const cards = element("div", "roadmap-cards");
    for (const item of group.items) {
      const card = element("article", "roadmap-card");
      card.append(element("span", "roadmap-area", item.area));
      card.append(element("h4", "", item.title));
      card.append(element("p", "", shortDescription(item.description, 66)));
      cards.append(card);
    }
    column.append(header, cards);
    target.append(column);
  }
  applyTranslations();
}

function renderFeaturedProjects(data) {
  const target = document.querySelector("#featured-project-grid");
  if (!target) return;
  const byId = new Map((Array.isArray(data?.projects) ? data.projects : []).map((project) => [project.id, project]));
  const featured = FEATURED_PROJECT_IDS.map((id) => byId.get(id)).filter(Boolean).slice(0, 9);
  target.replaceChildren();
  for (const project of featured) target.append(createProjectCard(project, { compact: true }));
  applyTranslations();
}

async function loadPublicData() {
  try {
    const [releaseResponse, roadmapResponse, projectsResponse] = await Promise.all([
      fetch("./data/releases.json", { cache: "no-cache" }),
      fetch("./data/roadmap.json", { cache: "no-cache" }),
      fetch("./data/projects.json", { cache: "no-cache" }),
    ]);
    if (!releaseResponse.ok || !roadmapResponse.ok || !projectsResponse.ok) {
      throw new Error("Could not load public company data.");
    }
    const [releaseData, roadmapData, projectsData] = await Promise.all([
      releaseResponse.json(), roadmapResponse.json(), projectsResponse.json()
    ]);
    renderReleases(releaseData);
    renderRoadmap(roadmapData);
    renderFeaturedProjects(projectsData);
  } catch {
    const releases = document.querySelector("#release-list");
    const projects = document.querySelector("#featured-project-grid");
    const roadmap = document.querySelector("#roadmap-board");
    if (releases) releases.append(element("p", "empty-state", "Release information is temporarily unavailable."));
    if (projects) projects.append(element("p", "empty-state", "Project directory is temporarily unavailable."));
    if (roadmap) roadmap.append(element("p", "empty-state", "Roadmap information is temporarily unavailable."));
    applyTranslations();
  }
}

if (typeof document !== "undefined") {
  await i18nReady;
  loadPublicData();
}
