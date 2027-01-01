import { projectArtworkPath, projectCategory, shortDescription } from "./projects-data.mjs";
import { translateText } from "./i18n.mjs";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function visibilityLabel(value) {
  if (value === "private") return "Private repository";
  if (value === "public") return "Public repository";
  return "Visibility not confirmed";
}

export function createProjectCard(project, { compact = false } = {}) {
  const card = node("details", compact ? "project-card project-card-compact" : "project-card");
  card.dataset.projectId = project.id;

  const trigger = node("summary", "project-card-trigger");
  const artwork = node("img", "project-card-artwork");
  artwork.src = projectArtworkPath(project);
  artwork.alt = project.name + " project artwork";
  artwork.loading = "lazy";
  artwork.decoding = "async";

  const preview = node("div", "project-card-preview");
  preview.append(node("span", "project-card-owner", project.fullName));
  preview.append(node("span", "project-card-category", projectCategory(project)));
  preview.append(node("h3", "project-card-title", project.name));
  preview.append(node("p", "project-card-summary", shortDescription(project.description, compact ? 36 : 88)));
  preview.append(node("span", "project-card-more", "View details +"));
  trigger.append(artwork, preview);

  const detail = node("div", "project-card-detail");
  detail.append(node("p", "project-card-full-description", project.description));
  const footer = node("div", "project-card-footer");
  footer.append(node("span", "project-card-visibility", visibilityLabel(project.visibility)));
  const link = node("a", "project-card-repository", "Open repository ↗");
  link.href = project.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  footer.append(link);
  detail.append(footer);

  card.append(trigger, detail);
  card.addEventListener("toggle", () => {
    const label = card.querySelector(".project-card-more");
    if (label) label.textContent = translateText(card.open ? "Hide details −" : "View details +");
  });
  return card;
}
