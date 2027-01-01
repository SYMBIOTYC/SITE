const GROUPS = new Map([
  ["official", ["SYMBIOTYC", "SpineAnimator"]],
  ["SYMBIOTYC", ["SYMBIOTYC"]],
  ["SpineAnimator", ["SpineAnimator"]],
  ["associated", ["vladleopold", "ukraine-devs"]],
  ["all", ["SYMBIOTYC", "SpineAnimator", "vladleopold", "ukraine-devs"]],
]);

const PALETTES = {
  SYMBIOTYC: ["#111923", "#182a3a", "#3475a9", "#8bc2e9", "#e56d48"],
  SpineAnimator: ["#1c1720", "#352536", "#8b4f83", "#d4a0cb", "#df704e"],
  vladleopold: ["#181b1b", "#273131", "#477c7b", "#a1c9c1", "#de9566"],
  "ukraine-devs": ["#1a1a24", "#292940", "#5d5d9d", "#b0b0e9", "#dc9b68"]
};

function normalize(value) {
  return String(value || "").normalize("NFKD").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function hash(value) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function escapeXml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export function filterPortfolio(projects, group = "all", query = "") {
  const accepted = new Set(GROUPS.get(group) || GROUPS.get("all"));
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

export function projectArtworkPath(project) {
  const id = String(project?.id || project?.slug || project?.fullName || project?.name || "project");
  const h = hash(id);
  const name = escapeXml(project?.name || id);
  const group = project?.group || "vladleopold";
  const [bg1, bg2, main, soft, accent] = PALETTES[group] || PALETTES.vladleopold;
  const variant = h % 5;
  const angle = (h % 33) - 16;
  const monogram = escapeXml(String(project?.name || id).replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "SY");
  const shapes = [
    `<circle cx="500" cy="300" r="135" fill="url(#core)"/><circle cx="500" cy="300" r="158" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="7 14"/><path d="M340 300Q500 75 660 300Q500 525 340 300Z" fill="none" stroke="white" stroke-width="5" opacity=".8"/>`,
    `<g transform="rotate(${angle} 500 300)"><rect x="365" y="165" width="270" height="270" rx="42" fill="url(#core)"/><rect x="408" y="208" width="184" height="184" rx="28" fill="none" stroke="white" stroke-width="6" opacity=".8"/><path d="M408 300H592M500 208V392" stroke="white" stroke-width="4" opacity=".65"/></g>`,
    `<path d="M500 120L690 230V370L500 480L310 370V230Z" fill="url(#core)"/><path d="M500 120V300L690 230M500 300L310 230M500 300V480" stroke="white" stroke-width="5" opacity=".75" fill="none"/>`,
    `<path d="M350 410C320 280 400 160 520 150C650 140 720 250 680 365C640 480 480 500 390 435" fill="none" stroke="url(#core)" stroke-width="68" stroke-linecap="round"/><path d="M360 410C405 280 495 235 585 270C640 292 660 350 650 395" fill="none" stroke="white" stroke-width="5" opacity=".8"/>`,
    `<g transform="rotate(${angle} 500 300)"><rect x="345" y="175" width="310" height="250" rx="24" fill="#151515" stroke="${main}" stroke-width="4"/><rect x="375" y="205" width="250" height="30" rx="8" fill="${soft}"/><path d="M382 390L450 300L505 350L570 270L620 390Z" fill="url(#core)"/><circle cx="600" cy="260" r="14" fill="${accent}"/></g>`
  ][variant];
  const dots = Array.from({ length: 7 }, (_, index) => {
    const x = 70 + ((h + index * 109) % 860);
    const y = 75 + (((h >>> (index % 4 * 5)) + index * 61) % 455);
    return `<circle cx="${x}" cy="${y}" r="${3 + ((h >>> (index % 5)) % 5)}" fill="${index % 2 ? accent : main}" opacity=".6"/>`;
  }).join("");
  const svg = `<svg id="project-${escapeXml(id)}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 620" role="img" aria-label="${name} project artwork">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient><linearGradient id="core" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${soft}"/><stop offset=".55" stop-color="${main}"/><stop offset="1" stop-color="${accent}"/></linearGradient><pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" fill="none" stroke="${soft}" stroke-opacity=".17"/></pattern><filter id="shadow"><feGaussianBlur stdDeviation="20"/></filter></defs>
<rect width="1000" height="620" fill="url(#bg)"/><rect width="1000" height="620" fill="url(#grid)"/>
<ellipse cx="500" cy="510" rx="235" ry="38" fill="${main}" opacity=".25" filter="url(#shadow)"/>
<path d="M40 175C245 5 740 160 960 80M35 475C280 620 720 330 965 520" fill="none" stroke="${accent}" stroke-width="3" opacity=".4"/>
${dots}${shapes}
<circle cx="500" cy="300" r="41" fill="#101010" fill-opacity=".9"/><text x="500" y="315" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="42" letter-spacing="-3" fill="#fff">${monogram}</text>
<path d="M70 70H180M70 70V150M930 550H820M930 550V470" stroke="${soft}" stroke-width="3" opacity=".8" fill="none"/>
<text x="75" y="565" font-family="Arial,sans-serif" font-size="16" letter-spacing="2" fill="#fff" opacity=".9">${escapeXml(group.toUpperCase())}</text><text x="925" y="565" font-family="Arial,sans-serif" font-size="12" letter-spacing="2" text-anchor="end" fill="#fff" opacity=".6">SYMBIOTYC / ECOSYSTEM</text>
</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export function shortDescription(value, limit = 84) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  const clipped = text.slice(0, limit - 1);
  const boundary = clipped.lastIndexOf(" ");
  return (boundary > limit * 0.55 ? clipped.slice(0, boundary) : clipped).replace(/[,:;—-]+$/, "") + "…";
}

export function projectCategory(project) {
  const s = (String(project?.name || "") + " " + String(project?.description || "")).toLowerCase();
  if (/spine|animat|skeleton|atlas|mesh|mask|2spine|blender/.test(s)) return "Creative tools";
  if (/cloud|worker|runner|vps|compute|desktop|vnc|qemu|ci.?cd|actions|infrastructure|build|deploy|registry/.test(s)) return "Cloud & infrastructure";
  if (/ai|agent|llm|mistral|codex|chat|model|prompt|automation|intelligent/.test(s)) return "AI & software";
  if (/game|casino|blackjack|plinko|slot|unity|ads|sdk/.test(s)) return "Games & apps";
  if (/shop|commerce|website|storefront|planner|editor|dashboard|web/.test(s)) return "Web products";
  return "Developer tools";
}
