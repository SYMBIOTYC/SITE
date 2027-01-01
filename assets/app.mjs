export function filterServices(services, query = "", category = "all") {
  const term = String(query).trim().toLocaleLowerCase();
  return services.filter((item) => {
    const searchable = [item.title, item.description, item.category].join(" ").toLocaleLowerCase();
    return (category === "all" || item.category === category) && (!term || searchable.includes(term));
  });
}
