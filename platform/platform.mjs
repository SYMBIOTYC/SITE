import { initialiseOwnerPreview } from "./owner-preview.mjs";

const terms = new Map([
  ["hour", { label: "1 час", seconds: 3600 }],
  ["day", { label: "1 день", seconds: 86400 }],
  ["month", { label: "1 месяц", seconds: 2592000 }],
  ["year", { label: "1 год", seconds: 31536000 }],
]);

const buttons = [...document.querySelectorAll("[data-term][data-seconds]")];
const selectedTerm = document.querySelector("#selectedTerm");
const selectedSeconds = document.querySelector("#selectedSeconds");
const launchButton = document.querySelector("#launchButton");

function formatSeconds(value) {
  return new Intl.NumberFormat("ru-RU").format(value) + " секунд";
}

function selectTerm(button) {
  const term = button?.dataset?.term;
  const configured = terms.get(term);
  if (!configured || Number(button.dataset.seconds) !== configured.seconds) return;

  for (const choice of buttons) {
    const active = choice === button;
    choice.classList.toggle("selected", active);
    choice.setAttribute("aria-pressed", String(active));
  }

  if (selectedTerm) selectedTerm.textContent = configured.label;
  if (selectedSeconds) selectedSeconds.textContent = formatSeconds(configured.seconds);
  if (launchButton) {
    launchButton.dataset.term = term;
    launchButton.dataset.seconds = String(configured.seconds);
  }
}

for (const button of buttons) {
  button.addEventListener("click", () => selectTerm(button));
}

const initiallySelected = buttons.find(button => button.getAttribute("aria-pressed") === "true") || buttons[0];
if (initiallySelected) selectTerm(initiallySelected);

initialiseOwnerPreview();

const navigationToggle = document.querySelector(".platform-nav-toggle");
const platformNavigation = document.querySelector("#platform-navigation");
if (navigationToggle && platformNavigation) {
  navigationToggle.addEventListener("click", () => {
    const expanded = navigationToggle.getAttribute("aria-expanded") !== "true";
    navigationToggle.setAttribute("aria-expanded", String(expanded));
    navigationToggle.setAttribute("aria-label", expanded ? "Закрыть меню" : "Открыть меню");
    document.body.classList.toggle("platform-nav-open", expanded);
  });
  platformNavigation.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    navigationToggle.setAttribute("aria-expanded", "false");
    navigationToggle.setAttribute("aria-label", "Открыть меню");
    document.body.classList.remove("platform-nav-open");
  }));
}
