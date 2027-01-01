const GROUPS = new Map([
  ["official", ["SYMBIOTYC", "SpineAnimator"]],
  ["SYMBIOTYC", ["SYMBIOTYC"]],
  ["SpineAnimator", ["SpineAnimator"]],
  ["associated", ["vladleopold", "ukraine-devs"]],
  ["all", ["SYMBIOTYC", "SpineAnimator", "vladleopold", "ukraine-devs"]],
]);

function normalize(value) {
  return String(value || "").normalize("NFKD").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function filterPortfolio(projects, group = "official", query = "") {
  const accepted = new Set(GROUPS.get(group) || GROUPS.get("official"));
  const normalized = normalize(query);
  return projects.filter((project) => {
    if (!accepted.has(project.group)) return false;
    if (!normalized) return true;
    return [project.name, project.fullName, project.owner, project.description]
      .some((value) => normalize(value).includes(normalized));
  });
}

export function portfolioCounts(projects) {
  return Object.fromEntries(
    ["SYMBIOTYC", "SpineAnimator", "vladleopold", "ukraine-devs"].map((group) => [
      group, projects.filter((project) => project.group === group).length
    ])
  );
}
