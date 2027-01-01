import { filterServices } from "./app.mjs";
import { applyTranslations, getIntlLocale, i18nReady } from "./i18n.mjs";
import { groupRoadmap, isValidProduct, isValidRelease, isValidRoadmapItem, sortReleases } from "./site-data.mjs";

const PRODUCT_ART = {
  "spine-animator": { src: "./assets/creative-art.svg", alt: "Creative animation artwork" },
  "cloud-psd-to-spine": { src: "./assets/ai-art.svg", alt: "AI-powered workflow artwork" },
  "symbiotyc-cloud": { src: "./assets/cloud-art.svg", alt: "Cloud infrastructure artwork" },
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDate(value) {
  return new Intl.DateTimeFormat(getIntlLocale(), { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(value));
}

function setMessage(target, message) {
  if (!target) return;
  target.replaceChildren(element("p", "empty-message", message));
  target.hidden = false;
  applyTranslations();
}

function renderLatestRelease(releases) {
  const target = document.querySelector("#latest-release");
  if (!target) return;
  target.replaceChildren();
  const latest = releases[0];
  if (!latest) {
    target.append(element("span", "eyebrow", "LATEST RELEASE"));
    target.append(element("h2", "", "The next release starts here."));
    target.append(element("p", "muted", "Public release notes and version history will appear here after the first publication."));
    const link = element("a", "text-link", "Explore release process →");
    link.href = "#release-workflow";
    target.append(link);
    return;
  }
  target.append(element("span", "eyebrow", "LATEST RELEASE"));
  const title = element("h2", "", latest.product + " " + latest.version);
  target.append(title);
  target.append(element("p", "latest-title", latest.title));
  target.append(element("p", "muted", latest.summary));
  target.append(element("span", "release-date", formatDate(latest.publishedAt) + " · " + latest.channel.toUpperCase()));
  const link = element("a", "text-link", "Read release notes →");
  link.href = "#releases";
  target.append(link);
}

function renderReleases(data) {
  const valid = Array.isArray(data?.releases) ? sortReleases(data.releases.filter(isValidRelease)) : [];
  const list = document.querySelector("#release-list");
  const empty = document.querySelector("#release-empty");
  const count = document.querySelector("#release-count");
  if (!list) return;
  list.replaceChildren();
  if (count) count.textContent = String(valid.length);
  if (empty) empty.hidden = valid.length > 0;
  for (const release of valid) {
    const article = element("article", "release-row");
    const marker = element("span", "release-marker", "↗");
    const body = element("div", "release-body");
    const meta = element("div", "release-meta", release.product + " · " + release.version + " · " + formatDate(release.publishedAt));
    const heading = element("h3", "", release.title);
    const summary = element("p", "", release.summary);
    const notes = element("details", "release-notes");
    const summaryLabel = element("summary", "", "Release notes");
    const notesText = element("p", "notes-text", release.notes);
    notes.append(summaryLabel, notesText);
    body.append(meta, heading, summary, notes);
    const side = element("div", "release-side");
    side.append(element("span", "channel " + release.channel, release.channel));
    if (release.url) {
      const external = element("a", "text-link", "Product release ↗");
      external.href = release.url;
      external.target = "_blank";
      external.rel = "noopener noreferrer";
      side.append(external);
    }
    article.append(marker, body, side);
    list.append(article);
  }
  renderLatestRelease(valid);
  applyTranslations();
}


function renderProducts(data) {
  const target = document.querySelector("#product-grid");
  const count = document.querySelector("#product-total");
  if (!target) return;
  const products = Array.isArray(data?.products) ? data.products.filter(isValidProduct) : [];
  target.replaceChildren();
  if (count) count.textContent = String(products.length);
  for (const product of products) {
    const link = element("a", "product-card");
    link.href = "./products/" + product.slug + ".html";
    link.setAttribute("aria-label", "View " + product.name);
    const artwork = PRODUCT_ART[product.slug];
    if (artwork) {
      const image = element("img", "product-card-art");
      image.src = artwork.src;
      image.alt = artwork.alt;
      image.loading = "lazy";
      link.append(image);
    }
    const meta = element("div", "product-card-meta");
    meta.append(element("span", "product-category", product.category));
    const title = element("h3", "", product.name);
    const description = element("p", "", product.summary);
    const footer = element("span", "product-open", "Product details →");
    link.append(meta, title, description, footer);
    target.append(link);
  }
  if (!products.length) setMessage(target, "The product directory is being prepared.");
  applyTranslations();
}

const ROADMAP_LABELS = {
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  PLANNED: "Planned",
  RELEASED: "Released",
};

function renderRoadmap(data) {
  const target = document.querySelector("#roadmap-board");
  if (!target) return;
  const items = Array.isArray(data?.items) ? data.items.filter(isValidRoadmapItem) : [];
  const groups = groupRoadmap(items);
  target.replaceChildren();
  if (!groups.length) {
    setMessage(target, "The roadmap is being prepared.");
    return;
  }
  for (const group of groups) {
    const column = element("section", "roadmap-column");
    const header = element("div", "roadmap-column-head");
    header.append(element("h3", "", ROADMAP_LABELS[group.status]));
    header.append(element("span", "roadmap-total", String(group.items.length)));
    const cards = element("div", "roadmap-cards");
    for (const item of group.items) {
      const card = element("article", "roadmap-card");
      card.append(element("span", "roadmap-area", item.area));
      card.append(element("h4", "", item.title));
      card.append(element("p", "", item.description));
      cards.append(card);
    }
    column.append(header, cards);
    target.append(column);
  }
  applyTranslations();
}

async function loadPublicData() {
  const releaseTarget = document.querySelector("#release-list");
  const roadmapTarget = document.querySelector("#roadmap-board");
  const productTarget = document.querySelector("#product-grid");
  try {
    const [releaseResponse, roadmapResponse, productResponse] = await Promise.all([
      fetch("./data/releases.json", { cache: "no-cache" }),
      fetch("./data/roadmap.json", { cache: "no-cache" }),
      fetch("./data/products.json", { cache: "no-cache" }),
    ]);
    if (!releaseResponse.ok || !roadmapResponse.ok || !productResponse.ok) throw new Error("Could not load public company data.");
    const [releaseData, roadmapData, productData] = await Promise.all([releaseResponse.json(), roadmapResponse.json(), productResponse.json()]);
    renderReleases(releaseData);
    renderRoadmap(roadmapData);
    renderProducts(productData);
  } catch (error) {
    setMessage(releaseTarget, "Release information is temporarily unavailable.");
    setMessage(roadmapTarget, "Roadmap information is temporarily unavailable.");
    setMessage(productTarget, "Product information is temporarily unavailable.");
  }
}

export { filterServices };

if (typeof document !== "undefined") {
  await i18nReady;
  const searchInput = document.querySelector("#project-search");
  const rows = [...document.querySelectorAll("[data-project]")];
  const count = document.querySelector("#project-count");
  const empty = document.querySelector("#project-empty");
  const filters = [...document.querySelectorAll("[data-project-filter]")];
  const items = rows.map((node) => ({
    element: node,
    title: node.dataset.title || "",
    description: node.dataset.description || "",
    category: node.dataset.category || "other",
  }));
  let category = "all";

  function renderProjects() {
    const visible = new Set(filterServices(items, searchInput?.value || "", category).map((item) => item.element));
    for (const row of rows) row.hidden = !visible.has(row);
    if (count) count.textContent = String(visible.size);
    if (empty) empty.hidden = visible.size > 0;
  }

  searchInput?.addEventListener("input", renderProjects);
  for (const button of filters) {
    button.addEventListener("click", () => {
      category = button.dataset.projectFilter || "all";
      for (const other of filters) other.setAttribute("aria-pressed", String(other === button));
      renderProjects();
    });
  }

  loadPublicData();
}
