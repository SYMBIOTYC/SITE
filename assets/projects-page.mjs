import { filterPortfolio } from "./projects-data.mjs";
import { createProjectCard } from "./project-cards.mjs";
import { applyTranslations, i18nReady, translateText } from "./i18n.mjs";

const DATA_URL = "./data/projects.json";
const PAGE_SIZE = 10;
const FILTERS = ["all", "official", "SYMBIOTYC", "SpineAnimator", "associated"];
const GROUP_ORDER = ["SYMBIOTYC", "SpineAnimator", "vladleopold", "ukraine-devs"];
const GROUP_LABELS = {
  SYMBIOTYC: "SYMBIOTYC",
  SpineAnimator: "SpineAnimator",
  vladleopold: "Associated projects",
  "ukraine-devs": "Related workspace",
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function start() {
  await i18nReady;
  const root = document.querySelector("#portfolio-results");
  const search = document.querySelector("#portfolio-search");
  const count = document.querySelector("#portfolio-count");
  const empty = document.querySelector("#portfolio-empty");
  const pager = document.querySelector("#portfolio-pagination");
  const filters = [...document.querySelectorAll("[data-portfolio-filter]")];
  if (!root) return;

  try {
    const response = await fetch(DATA_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error("Portfolio data unavailable");
    const data = await response.json();
    const params = new URLSearchParams(location.search);
    let selected = params.get("group") || "all";
    if (!FILTERS.includes(selected)) selected = "all";
    let page = Math.max(1, Number(params.get("page")) || 1);

    function drawPagination(totalPages) {
      if (!pager) return;
      pager.replaceChildren();
      if (totalPages <= 1) return;
      const previous = element("button", "pagination-button", "←");
      previous.type = "button";
      previous.disabled = page === 1;
      previous.setAttribute("aria-label", translateText("Previous page"));
      previous.addEventListener("click", () => { page -= 1; render(); });
      pager.append(previous);

      const maxButtons = 5;
      let first = Math.max(1, page - Math.floor(maxButtons / 2));
      let last = Math.min(totalPages, first + maxButtons - 1);
      first = Math.max(1, last - maxButtons + 1);
      for (let number = first; number <= last; number += 1) {
        const button = element("button", number === page ? "pagination-button is-current" : "pagination-button", String(number));
        button.type = "button";
        button.setAttribute("aria-label", translateText("Page") + " " + number);
        button.setAttribute("aria-current", number === page ? "page" : "false");
        button.addEventListener("click", () => { page = number; render(); });
        pager.append(button);
      }

      const next = element("button", "pagination-button", "→");
      next.type = "button";
      next.disabled = page === totalPages;
      next.setAttribute("aria-label", translateText("Next page"));
      next.addEventListener("click", () => { page += 1; render(); });
      pager.append(next);
    }

    function render() {
      const results = filterPortfolio(data.projects || [], selected, search?.value || "");
      const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
      page = Math.min(page, totalPages);
      const start = (page - 1) * PAGE_SIZE;
      const visible = results.slice(start, start + PAGE_SIZE);
      root.replaceChildren();
      root.setAttribute("aria-busy", "false");

      for (const groupId of GROUP_ORDER) {
        const entries = visible.filter((project) => project.group === groupId);
        if (!entries.length) continue;
        const section = element("section", "portfolio-group");
        const heading = element("div", "portfolio-group-heading");
        heading.append(element("h2", "", GROUP_LABELS[groupId]));
        heading.append(element("span", "portfolio-group-count", String(entries.length)));
        const grid = element("div", "portfolio-grid");
        for (const project of entries) grid.append(createProjectCard(project));
        section.append(heading, grid);
        root.append(section);
      }

      if (count) {
        count.textContent = results.length
          ? "Showing " + (start + 1) + "–" + Math.min(start + PAGE_SIZE, results.length) + " of " + results.length
          : "0 projects";
      }
      if (empty) empty.hidden = results.length > 0;
      for (const button of filters) {
        const active = button.dataset.portfolioFilter === selected;
        button.setAttribute("aria-pressed", String(active));
      }
      drawPagination(totalPages);
      const url = new URL(location.href);
      if (selected === "all") url.searchParams.delete("group");
      else url.searchParams.set("group", selected);
      if (page > 1) url.searchParams.set("page", String(page));
      else url.searchParams.delete("page");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      applyTranslations();
    }

    search?.addEventListener("input", () => { page = 1; render(); });
    for (const button of filters) {
      button.addEventListener("click", () => {
        selected = button.dataset.portfolioFilter || "all";
        page = 1;
        render();
      });
    }
    render();
  } catch {
    root.replaceChildren();
    root.setAttribute("aria-busy", "false");
    if (empty) {
      empty.hidden = false;
      empty.textContent = "The project inventory is temporarily unavailable.";
    }
    applyTranslations();
  }
}

if (typeof document !== "undefined") start();
