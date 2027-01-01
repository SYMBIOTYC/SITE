import { filterReleases } from "./site-data.mjs";
import { applyTranslations, getIntlLocale, i18nReady } from "./i18n.mjs";

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function fmt(value) {
  return new Intl.DateTimeFormat(getIntlLocale(), {year:"numeric",month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(value));
}

async function start() {
  await i18nReady;
  const target = document.querySelector("#release-list");
  const empty = document.querySelector("#release-empty");
  const count = document.querySelector("#release-count");
  const productSelect = document.querySelector("#product-filter");
  const search = document.querySelector("#release-search");
  try {
    const [releaseResponse, productResponse] = await Promise.all([
      fetch("./data/releases.json", {cache:"no-cache"}),
      fetch("./data/products.json", {cache:"no-cache"})
    ]);
    if (!releaseResponse.ok || !productResponse.ok) throw new Error("Release data is not available.");
    const [releaseData, productData] = await Promise.all([releaseResponse.json(), productResponse.json()]);
    const products = Array.isArray(productData.products) ? productData.products : [];
    const releases = Array.isArray(releaseData.releases) ? releaseData.releases : [];
    for (const product of products) {
      const option = make("option", "", product.name);
      option.value = product.slug;
      productSelect.append(option);
    }
    const urlProduct = new URLSearchParams(window.location.search).get("product");
    if (urlProduct && products.some((product) => product.slug === urlProduct)) productSelect.value = urlProduct;

    function render() {
      const filtered = filterReleases(releases, productSelect.value).filter((release) => {
        const query = (search.value || "").trim().toLocaleLowerCase();
        return !query || [release.product, release.version, release.title, release.summary, release.notes].join(" ").toLocaleLowerCase().includes(query);
      });
      target.replaceChildren();
      if (count) count.textContent = String(filtered.length);
      if (empty) empty.classList.toggle("hidden", filtered.length > 0);
      for (const release of filtered) {
        const row = make("article", "release");
        const dot = make("span", "dot", "↗");
        const body = make("div", "");
        body.append(make("div", "meta", release.product + " · " + release.version + " · " + fmt(release.publishedAt)));
        body.append(make("h3", "", release.title));
        body.append(make("p", "", release.summary));
        const details = make("details", "");
        details.append(make("summary", "", "Read release notes"));
        details.append(make("p", "notes", release.notes));
        body.append(details);
        const side = make("div", "side");
        side.append(make("span", "tag " + release.channel, release.channel));
        const productLink = make("a", "", "Product page →");
        productLink.href = "./products/" + release.productSlug + ".html";
        side.append(productLink);
        if (release.url) {
          const external = make("a", "", "Release asset ↗");
          external.href = release.url; external.target="_blank"; external.rel="noopener noreferrer";
          side.append(external);
        }
        row.append(dot, body, side);
        target.append(row);
      }
      applyTranslations();
    }
    productSelect.addEventListener("change", render);
    search.addEventListener("input", render);
    render();
  } catch {
    target.replaceChildren(make("p", "empty", "Release data is temporarily unavailable."));
    if (empty) empty.classList.add("hidden");
    applyTranslations();
  }
}
if (typeof document !== "undefined") start();
