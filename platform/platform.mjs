import { initialiseOwnerPreview } from "./owner-preview.mjs";

const machineCards = [...document.querySelectorAll("[data-machine-type]")];
const leaseCards = [...document.querySelectorAll("[data-term][data-days]")];
const selectedMachineName = document.querySelector("#selectedMachine");
const selectedTermName = document.querySelector("#selectedTerm");
const selectedPrice = document.querySelector("#selectedPrice");
const launchButton = document.querySelector("#launchButton");
const launchHint = document.querySelector("#launchHint");

const machines = new Map(machineCards.map(card => [
  card.dataset.machineType,
  card.querySelector(".machine-name")?.textContent?.trim() || card.dataset.machineType,
]));

const leaseTerms = new Map([
  ["day", { label: "1 день", days: 1, paid: false }],
  ["week", { label: "7 дней", days: 7, paid: false }],
  ["month", { label: "30 дней", days: 30, paid: false }],
  ["year", { label: "365 дней", days: 365, paid: false }],
  ["forever", { label: "Навсегда", days: 0, paid: true }],
]);

let activeMachine = machineCards.find(card => card.getAttribute("aria-pressed") === "true") || machineCards[0];
let activeLease = leaseCards.find(card => card.getAttribute("aria-pressed") === "true") || leaseCards[0];

function updateRentalSummary() {
  const machineType = activeMachine?.dataset.machineType;
  const term = leaseTerms.get(activeLease?.dataset.term);
  if (selectedMachineName) selectedMachineName.textContent = machines.get(machineType) || "Сервер";
  if (selectedTermName) selectedTermName.textContent = term?.label || "Срок не выбран";
  if (selectedPrice) selectedPrice.textContent = term?.paid ? "Платная аренда · бессрочно" : "Без оплаты";
  if (launchButton) {
    launchButton.textContent = term?.paid ? "Оформить платную аренду" : "Взять в аренду";
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    launchButton.append(arrow);
  }
}

function selectMachine(card) {
  if (!card || !machineCards.includes(card)) return;
  activeMachine = card;
  for (const choice of machineCards) {
    const selected = choice === card;
    choice.classList.toggle("selected", selected);
    choice.setAttribute("aria-pressed", String(selected));
  }
  updateRentalSummary();
}

function selectLease(card) {
  if (!card || !leaseCards.includes(card)) return;
  const term = leaseTerms.get(card.dataset.term);
  if (!term || Number(card.dataset.days) !== term.days || String(term.paid) !== card.dataset.paid) return;
  activeLease = card;
  for (const choice of leaseCards) {
    const selected = choice === card;
    choice.classList.toggle("selected", selected);
    choice.setAttribute("aria-pressed", String(selected));
  }
  updateRentalSummary();
}

for (const card of machineCards) card.addEventListener("click", () => selectMachine(card));
for (const card of leaseCards) card.addEventListener("click", () => selectLease(card));

if (launchButton) {
  launchButton.addEventListener("click", () => {
    const machineType = activeMachine?.dataset.machineType;
    const machineName = machines.get(machineType) || "выбранного типа";
    const term = leaseTerms.get(activeLease?.dataset.term);
    const available = activeMachine?.dataset.available === "true";
    if (!available) {
      if (launchHint) {
        launchHint.textContent = `Нет свободных серверов типа ${machineName}. Аренда не создана, оплата не списана. Выбранные параметры сохранены.`;
      }
      return;
    }
    if (launchHint) {
      launchHint.textContent = term?.paid
        ? "Совместимый сервер найден, но платёжный и арендный API ещё не подключён. Ничего не списано."
        : "Совместимый сервер найден, но арендный API ещё не подключён. Машина не создана.";
    }
  });
}

updateRentalSummary();
initialiseOwnerPreview();
