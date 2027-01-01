import { filterPortfolio } from "./projects-data.mjs";
import { applyTranslations, i18nReady } from "./i18n.mjs";

const DATA_URL = "./data/projects.json";
const GROUP_LABELS = {
  SYMBIOTYC: "SYMBIOTYC",
  SpineAnimator: "SpineAnimator",
  vladleopold: "Associated projects",
  "ukraine-devs": "Related workspace",
};
const FILTERS = ["official", "SYMBIOTYC", "SpineAnimator", "associated", "all"];

function make(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function visibilityLabel(value) {
  if (value === "private") return "Private repository";
  if (value === "public") return "Public repository";
  return "Visibility not confirmed";
}

async function start() {
  await i18nReady;
  const root = document.querySelector("#portfolio-results");
  const search = document.querySelector("#portfolio-search");
  const count = document.querySelector("#portfolio-count");
  const empty = document.querySelector("#portfolio-empty");
  const filters = [...document.querySelectorAll("[data-portfolio-filter]")];
  if (!root) return;

  try {
    const response = await fetch(DATA_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error("Portfolio data unavailable");
    const data = await response.json();
    let selected = new URLSearchParams(location.search).get("group") || "official";
    if (!FILTERS.includes(selected)) selected = "official";

    function render() {
      const results = filterPortfolio(data.projects || [], selected, search?.value || "");
      root.replaceChildren();
      if (count) count.textContent = String(results.length);

      for (const groupId of ["SYMBIOTYC", "SpineAnimator", "vladleopold", "ukraine-devs"]) {
        const entries = results.filter((item) => item.group === groupId);
        if (!entries.length) continue;
        const section = make("section", "portfolio-group");
        section.append(make("div", "portfolio-group-heading", GROUP_LABELS[groupId]));
        const list = make("div", "portfolio-list");
        for (const item of entries) {
          const article = make("article", "portfolio-item");
          const identity = make("div", "portfolio-identity");
          identity.append(make("span", "portfolio-owner", item.fullName));
          identity.append(make("h3", "", item.name));
          identity.append(make("p", "portfolio-description", item.description));
          const meta = make("div", "portfolio-meta");
          meta.append(make("span", "portfolio-visibility", visibilityLabel(item.visibility)));
          const link = make("a", "portfolio-link", "Open repository ↗");
          link.href = item.url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          meta.append(link);
          article.append(identity, meta);
          list.append(article);
        }
        section.append(list);
        root.append(section);
      }

      if (empty) empty.hidden = results.length > 0;
      for (const button of filters) {
        const active = button.dataset.portfolioFilter === selected;
        button.setAttribute("aria-pressed", String(active));
      }
      applyTranslations();
    }

    search?.addEventListener("input", render);
    for (const button of filters) {
      button.addEventListener("click", () => {
        selected = button.dataset.portfolioFilter || "official";
        render();
      });
    }
    render();
  } catch {
    root.replaceChildren();
    if (empty) {
      empty.hidden = false;
      empty.textContent = "The project inventory is temporarily unavailable.";
    }
    applyTranslations();
  }
}

if (typeof document !== "undefined") start();
