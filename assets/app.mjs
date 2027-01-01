export function filterServices(services, query = "", category = "all") {
  const term = query.trim().toLocaleLowerCase();
  return services.filter((item) => {
    const text = `${item.title} ${item.description} ${item.category}`.toLocaleLowerCase();
    return (category === "all" || item.category === category) && (!term || text.includes(term));
  });
}

if (typeof document !== "undefined") {
  const input = document.querySelector("#service-search");
  const rows = [...document.querySelectorAll("[data-service]")];
  const count = document.querySelector("#service-count");
  const empty = document.querySelector("#empty-state");
  const buttons = [...document.querySelectorAll("[data-filter]")];
  const items = rows.map((element) => ({
    element,
    title: element.dataset.title || "",
    description: element.dataset.description || "",
    category: element.dataset.category || "other",
  }));
  let category = "all";

  function render() {
    const visible = new Set(filterServices(items, input?.value || "", category).map((item) => item.element));
    for (const row of rows) row.hidden = !visible.has(row);
    if (count) count.textContent = String(visible.size);
    if (empty) empty.hidden = visible.size > 0;
  }

  input?.addEventListener("input", render);
  for (const button of buttons) {
    button.addEventListener("click", () => {
      category = button.dataset.filter || "all";
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      render();
    });
  }
}
