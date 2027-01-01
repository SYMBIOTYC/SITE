const LOCALES = ["en", "uk", "ru", "fr", "zh"];
const LANGUAGE_LABELS = { en: "EN", uk: "UK", ru: "RU", fr: "FR", zh: "中文" };
const INTL_LOCALES = { en: "en-US", uk: "uk-UA", ru: "ru-RU", fr: "fr-FR", zh: "zh-CN" };
let activeLocale = "en";
let dictionaries = {};
let translationData = {};
const attributeSources = new WeakMap();

export function resolveLocale(...candidates) {
  for (const candidate of candidates.flat()) {
    const normalized = String(candidate || "").trim().toLowerCase();
    if (!normalized) continue;
    const language = normalized.split(/[-_]/)[0];
    if (LOCALES.includes(language)) return language;
  }
  return "en";
}

export function translateText(value, locale = "en", source = dictionaries) {
  const text = String(value ?? "");
  if (locale === "en") return text;
  return source?.[locale]?.[text] || text;
}

export function getCurrentLocale() {
  return activeLocale;
}

export function getIntlLocale() {
  return INTL_LOCALES[activeLocale] || INTL_LOCALES.en;
}

function assetBase() {
  const path = globalThis.location?.pathname || "/";
  return path.split("/").filter(Boolean).length > 1 ? "../" : "./";
}

function setLocaleInUrl(locale) {
  try {
    const url = new URL(globalThis.location.href);
    if (locale === "en") url.searchParams.delete("lang");
    else url.searchParams.set("lang", locale);
    globalThis.history.replaceState(null, "", url.pathname + url.search + url.hash);
  } catch {
    // URL updates are optional; local preference still persists.
  }
}

function rememberLocale(locale) {
  try {
    globalThis.localStorage.setItem("symbiotyc-language", locale);
  } catch {
    // Private browsing or storage policies may disable localStorage.
  }
}

function readStoredLocale() {
  try {
    return globalThis.localStorage.getItem("symbiotyc-language") || "";
  } catch {
    return "";
  }
}

function browserLocales() {
  try {
    return globalThis.navigator?.languages?.length
      ? globalThis.navigator.languages
      : [globalThis.navigator?.language || ""];
  } catch {
    return [];
  }
}

function sourceText(node) {
  if (!Object.hasOwn(node, "__symbiotycSourceText")) {
    Object.defineProperty(node, "__symbiotycSourceText", {
      value: node.nodeValue,
      writable: true,
      configurable: true
    });
  }
  return node.__symbiotycSourceText;
}

function translateAttributes(root) {
  const selector = "[placeholder], [aria-label], [title], [alt]";
  const nodes = [];
  if (root.nodeType === 1 && root.matches?.(selector)) nodes.push(root);
  nodes.push(...(root.querySelectorAll?.(selector) || []));
  for (const node of nodes) {
    let originals = attributeSources.get(node);
    if (!originals) {
      originals = new Map();
      attributeSources.set(node, originals);
    }
    for (const name of ["placeholder", "aria-label", "title", "alt"]) {
      if (!node.hasAttribute(name)) continue;
      if (!originals.has(name)) originals.set(name, node.getAttribute(name));
      node.setAttribute(name, translateText(originals.get(name), activeLocale));
    }
  }
}

export function applyTranslations(root = globalThis.document?.body) {
  if (!root || !globalThis.document) return;
  const document = root.ownerDocument || globalThis.document;
  const walker = document.createTreeWalker(root, 4);
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|OPTION)$/.test(parent.tagName)) continue;
    const original = sourceText(node);
    const leading = original.match(/^\s*/)?.[0] || "";
    const trailing = original.match(/\s*$/)?.[0] || "";
    const core = original.slice(leading.length, original.length - trailing.length || undefined);
    if (!core) continue;
    const translated = translateText(core.replace(/\s+/g, " "), activeLocale);
    node.nodeValue = leading + translated + trailing;
  }
  translateAttributes(root);

  if (root === document.body || root === document.documentElement) {
    if (!Object.hasOwn(document, "__symbiotycTitle")) {
      Object.defineProperty(document, "__symbiotycTitle", { value: document.title, writable: true });
    }
    document.title = translateText(document.__symbiotycTitle, activeLocale);
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      if (!description.dataset.sourceContent) description.dataset.sourceContent = description.content;
      description.content = translateText(description.dataset.sourceContent, activeLocale);
    }
    const socialDescription = document.querySelector('meta[property="og:description"]');
    if (socialDescription) {
      if (!socialDescription.dataset.sourceContent) socialDescription.dataset.sourceContent = socialDescription.content;
      socialDescription.content = translateText(socialDescription.dataset.sourceContent, activeLocale);
    }
    document.documentElement.lang = activeLocale === "zh" ? "zh-CN" : activeLocale;
  }
}

function bindLanguageSelector(select) {
  if (select.dataset.localeHandlerBound === "true") return;
  select.addEventListener("change", () => {
    activeLocale = resolveLocale(select.value);
    rememberLocale(activeLocale);
    setLocaleInUrl(activeLocale);
    applyTranslations(document.body);
  });
  select.dataset.localeHandlerBound = "true";
}

function mountSkipLink() {
  const main = document.querySelector("main");
  if (!main) return;
  if (!main.id) main.id = "main-content";
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  if (document.querySelector("body > .skip-link")) return;
  const link = document.createElement("a");
  link.className = "skip-link";
  link.href = "#" + main.id;
  link.textContent = "Skip to main content";
  document.body.prepend(link);
}

function labelNavigationLandmarks() {
  for (const nav of document.querySelectorAll("nav")) {
    if (nav.hasAttribute("aria-label") || nav.hasAttribute("aria-labelledby")) continue;
    nav.setAttribute("aria-label", nav.closest("header") ? "Main navigation" : "Section navigation");
  }
}

function mountLanguageSelector() {
  const header = document.querySelector("header .bar, header .topbar-in");
  if (!header) return;
  const existing = header.querySelector("#site-language");
  if (existing) {
    bindLanguageSelector(existing);
    return;
  }
  const label = document.createElement("label");
  label.className = "language-control";
  label.setAttribute("aria-label", "Language");
  const sr = document.createElement("span");
  sr.className = "sr-only";
  sr.textContent = "Language";
  const select = document.createElement("select");
  select.id = "site-language";
  select.className = "language-switcher";
  select.setAttribute("aria-label", "Language");
  select.title = "Choose language";
  for (const locale of LOCALES) {
    const option = document.createElement("option");
    option.value = locale;
    option.textContent = LANGUAGE_LABELS[locale];
    select.append(option);
  }
  select.value = activeLocale;
  bindLanguageSelector(select);
  label.append(sr, select);
  const spacer = header.querySelector(".spacer");
  if (spacer) spacer.after(label);
  else header.append(label);
}

function mountFooterMark() {
  const footer = document.querySelector("footer .wrap");
  if (!footer || footer.querySelector(".footer-logo")) return;
  const image = document.createElement("img");
  image.className = "footer-logo";
  image.src = assetBase() + "assets/logo-symbiotyc-white.webp";
  image.alt = "";
  image.width = 24;
  image.height = 24;
  image.setAttribute("aria-hidden", "true");
  footer.prepend(image);
}

export async function initI18n() {
  if (!globalThis.document) return activeLocale;
  const queryLocale = new URLSearchParams(globalThis.location?.search || "").get("lang");
  activeLocale = resolveLocale(queryLocale, readStoredLocale(), browserLocales());
  try {
    const url = new URL("../data/translations.json", import.meta.url);
    const response = await fetch(url, { cache: "no-cache" });
    if (response.ok) {
      translationData = await response.json();
      dictionaries = translationData.languages || {};
    }
  } catch {
    dictionaries = {};
  }
  mountSkipLink();
  labelNavigationLandmarks();
  mountLanguageSelector();
  mountFooterMark();
  applyTranslations(document.body);
  const select = document.querySelector("#site-language");
  if (select) select.value = activeLocale;
  return activeLocale;
}

export const i18nReady = typeof document !== "undefined" ? initI18n() : Promise.resolve("en");
