import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveLocale, translateText } from "../assets/i18n.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(root, "data/translations.json"), "utf8"));

test("language negotiation supports English, Ukrainian, Russian, French and Simplified Chinese", () => {
  assert.equal(resolveLocale("uk-UA"), "uk");
  assert.equal(resolveLocale("ru-RU"), "ru");
  assert.equal(resolveLocale("fr-CA"), "fr");
  assert.equal(resolveLocale("zh-CN"), "zh");
  assert.equal(resolveLocale("zh-Hans"), "zh");
  assert.equal(resolveLocale("en-GB"), "en");
  assert.equal(resolveLocale("de-DE"), "en");
});

test("translation dictionaries cover all four non-English site languages", () => {
  for (const locale of ["uk", "ru", "fr", "zh"]) {
    assert.ok(Object.keys(data.languages[locale] || {}).length >= 900, locale + " dictionary must be populated");
    assert.ok(data.languages[locale].Products, locale + " Products translation");
    assert.ok(data.languages[locale].Documentation, locale + " Documentation translation");
    assert.ok(data.languages[locale]["We turn ambitious ideas into useful software."], locale + " original homepage headline");
    assert.ok(data.languages[locale]["Software for the ideas shaping tomorrow."], locale + " editorial homepage headline");
    assert.ok(data.languages[locale]["Cloud & developer systems"], locale + " capability story");
    assert.ok(data.languages[locale]["SELECTED PROJECTS"], locale + " homepage project label");
    assert.ok(data.languages[locale].RELEASES, locale + " homepage release label");
    assert.ok(data.languages[locale].ROADMAP, locale + " homepage roadmap label");
    assert.ok(data.languages[locale]["No public releases yet."], locale + " empty release state");
    assert.ok(data.languages[locale].Docs, locale + " compact navigation label");
    assert.ok(data.languages[locale]["SYMBIOTYC — Software for what’s next"], locale + " homepage browser title");
  }
});

test("translation lookup preserves product names and falls back for unknown identifiers", () => {
  assert.equal(translateText("SYMBIOTYC", "ru", data.languages), "SYMBIOTYC");
  assert.equal(translateText("Untranslated technical identifier", "fr", data.languages), "Untranslated technical identifier");
  assert.notEqual(translateText("Products", "uk", data.languages), "Products");
  assert.notEqual(translateText("Private repository", "zh", data.languages), "Private repository");
});

test("every public page references both supplied brand assets and the language initializer", () => {
  const rootPages = ["index.html", "projects.html", "releases.html", "404.html"];
  const productPages = fs.readdirSync(path.join(root, "products")).filter((name) => name.endsWith(".html")).map((name) => "products/" + name);
  const docPages = fs.readdirSync(path.join(root, "documentation")).filter((name) => name.endsWith(".html")).map((name) => "documentation/" + name);
  for (const page of [...rootPages, ...productPages, ...docPages]) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    assert.ok(html.includes("logo-symbiotyc-black.webp"), page + " must show the supplied black logo");
    assert.ok(html.includes("i18n.mjs"), page + " must load language support");
    assert.match(html, /lang="en"/, page + " must retain English as the source language");
  }
  assert.ok(fs.existsSync(path.join(root, "assets/logo-symbiotyc-black.webp")));
  assert.ok(fs.existsSync(path.join(root, "assets/logo-symbiotyc-white.webp")));
});

test("the not-found page supports all five site languages", () => {
  const html = fs.readFileSync(path.join(root, "404.html"), "utf8");
  assert.match(html, /class=["'][^"']*topbar-in[^"']*["']/);
  assert.match(html, /assets\/i18n\.mjs/);
  assert.match(html, /id=["']site-language["']/);
  assert.match(html, /Company home/);
  assert.match(html, /Explore projects/);
  assert.match(html, /Read documentation ↗/);

  for (const locale of ["uk", "ru", "fr", "zh"]) {
    const dictionary = data.languages[locale] || {};
    for (const key of [
      "ERROR 404 · PAGE NOT FOUND",
      "That page isn't here.",
      "The address may have changed, or the page may have been removed.",
      "Read documentation ↗",
      "Helpful destinations"
    ]) {
      assert.ok(dictionary[key], locale + " must translate 404 text: " + key);
    }
  }
});


test("a pre-rendered language selector receives one change handler without recursion", () => {
  const source = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  const binding = source.match(/function bindLanguageSelector\(select\)\s*\{([\s\S]*?)\n\}/)?.[1] || "";
  assert.ok(binding, "the shared language selector binding must exist");
  assert.match(binding, /addEventListener\(["']change["']/);
  assert.doesNotMatch(binding, /bindLanguageSelector\(select\)/);
});


test("shared navigation adds a keyboard skip link and names every navigation landmark", () => {
  const source = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  assert.match(source, /function mountSkipLink\(\)/);
  assert.match(source, /main\.setAttribute\(["']tabindex["'],\s*["']-1["']\)/);
  assert.match(source, /nav\.setAttribute\(["']aria-label["']/);
  for (const locale of ["uk", "ru", "fr", "zh"]) {
    assert.ok(data.languages[locale]["Skip to main content"], locale + " skip-link translation");
    assert.ok(data.languages[locale]["Section navigation"], locale + " navigation landmark translation");
  }
});

test("mobile navigation is keyboard accessible and translated in every supported locale", () => {
  const source = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  assert.match(source, /function mountMobileNavigation\(\)/);
  assert.match(source, /aria-controls/);
  assert.match(source, /aria-expanded/);
  assert.match(source, /mobile-nav-open/);
  assert.match(source, /event\.key === ["']Escape["']/);
  for (const locale of ["uk", "ru", "fr", "zh"]) {
    assert.ok(data.languages[locale]["Open navigation"], locale + " open-menu translation");
    assert.ok(data.languages[locale]["Close navigation"], locale + " close-menu translation");
  }
});


test("runtime translation assets are split per locale and match the master dictionary", () => {
  const source = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  assert.match(source, /async function loadLocaleDictionary\(locale\)/);
  assert.match(source, /data\/translations\/\$\{locale\}\.json/);
  assert.match(source, /if \(locale === "en"\)/);
  assert.doesNotMatch(source, /new URL\(["']\.\.\/data\/translations\.json["']/);

  for (const locale of ["uk", "ru", "fr", "zh"]) {
    const file = path.join(root, "data", "translations", locale + ".json");
    assert.ok(fs.existsSync(file), locale + " runtime dictionary must exist");
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), data.languages[locale],
      locale + " runtime dictionary must match the reviewed master source");
  }
});


test("rapid locale changes ignore stale dictionary requests and use normal HTTP caching", () => {
  const source = fs.readFileSync(path.join(root, "assets/i18n.mjs"), "utf8");
  assert.match(source, /let localeChangeSequence = 0/);
  assert.match(source, /const requestId = \\+\\+localeChangeSequence/);
  assert.match(source, /if \(requestId !== localeChangeSequence\) return/);
  assert.doesNotMatch(source, /cache:\\s*["']force-cache["']/);
});
