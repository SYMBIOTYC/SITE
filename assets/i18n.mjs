const LOCALES = ["en", "uk", "ru", "fr", "zh"];
const LANGUAGE_LABELS = { en: "EN", uk: "UK", ru: "RU", fr: "FR", zh: "中文" };
const INTL_LOCALES = { en: "en-US", uk: "uk-UA", ru: "ru-RU", fr: "fr-FR", zh: "zh-CN" };
let activeLocale = "en";
let dictionaries = {};
let localeChangeSequence = 0;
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

async function loadLocaleDictionary(locale) {
  if (locale === "en") {
    dictionaries.en = {};
    return dictionaries.en;
  }
  if (Object.hasOwn(dictionaries, locale)) return dictionaries[locale];
  try {
    const url = new URL(`../data/translations/${locale}.json`, import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Translation dictionary returned HTTP ${response.status}`);
    const dictionary = await response.json();
    dictionaries[locale] = dictionary && typeof dictionary === "object" ? dictionary : {};
  } catch {
    dictionaries[locale] = {};
  }
  return dictionaries[locale];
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
  select.addEventListener("change", async () => {
    const requestId = ++localeChangeSequence;
    const nextLocale = resolveLocale(select.value);
    await loadLocaleDictionary(nextLocale);
    if (requestId !== localeChangeSequence) return;
    activeLocale = nextLocale;
    rememberLocale(activeLocale);
    setLocaleInUrl(activeLocale);
    applyTranslations(document.body);
    updateMobileNavigationLabels();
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

function mobileNavigationLabel(expanded) {
  return translateText(expanded ? "Close navigation" : "Open navigation", activeLocale);
}

function updateMobileNavigationLabels() {
  for (const button of document.querySelectorAll("header .mobile-nav-toggle")) {
    const label = mobileNavigationLabel(button.getAttribute("aria-expanded") === "true");
    button.setAttribute("aria-label", label);
    button.title = label;
  }
}

function mountMobileNavigation() {
  for (const [index, header] of Array.from(document.querySelectorAll("header")).entries()) {
    const container = header.querySelector(".bar, .topbar-in");
    const nav = container?.querySelector("nav.nav");
    if (!container || !nav) continue;

    if (!nav.id) nav.id = `site-primary-navigation-${index + 1}`;
    if (container.querySelector(".mobile-nav-toggle")) continue;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "mobile-nav-toggle";
    button.setAttribute("aria-controls", nav.id);
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", mobileNavigationLabel(false));
    button.title = mobileNavigationLabel(false);

    const icon = document.createElement("span");
    icon.className = "mobile-nav-icon";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);

    const setOpen = (open, restoreFocus = false) => {
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", mobileNavigationLabel(open));
      button.title = mobileNavigationLabel(open);
      document.body.classList.toggle("mobile-nav-open", open);
      if (restoreFocus) button.focus();
    };

    button.addEventListener("click", () => {
      setOpen(button.getAttribute("aria-expanded") !== "true");
    });
    nav.querySelectorAll("a[href]").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
        setOpen(false, true);
      }
    });
    document.addEventListener("click", (event) => {
      if (button.getAttribute("aria-expanded") === "true" &&
          !container.contains(event.target)) {
        setOpen(false);
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 650 && button.getAttribute("aria-expanded") === "true") {
        setOpen(false);
      }
    });

    const languageControl = container.querySelector(".language-control");
    if (languageControl) languageControl.after(button);
    else {
      const spacer = container.querySelector(".spacer");
      (spacer || nav).after(button);
    }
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
  await loadLocaleDictionary(activeLocale);
  mountSkipLink();
  labelNavigationLandmarks();
  mountMobileNavigation();
  mountLanguageSelector();
  mountFooterMark();
  applyTranslations(document.body);
  updateMobileNavigationLabels();
  const select = document.querySelector("#site-language");
  if (select) select.value = activeLocale;
  return activeLocale;
}

export const i18nReady = typeof document !== "undefined" ? initI18n() : Promise.resolve("en");
