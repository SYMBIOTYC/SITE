import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = fs.readFileSync(path.join(root, "platform/index.html"), "utf8");
const styles = fs.readFileSync(path.join(root, "platform/platform.css"), "utf8");

test("owner preview does not publish a shared desktop capability in static HTML", () => {
  assert.match(page, /class="owner-preview-card"/);
  assert.match(page, /id="ownerPreviewLink"[^>]*aria-disabled="true"/);
  assert.doesNotMatch(page, /https:\/\/desktop(?:-[a-f0-9]{32})?\.symbiotyc\.net\/vnc\.html/);
  assert.match(page, /OWNER PREVIEW \/ TEMPORARY TEST HOST/);
});

test("temporary owner preview stays separate from public workspace admission", () => {
  assert.match(page, /id="capacityStatus"/);
  assert.match(page, /Публичных серверов пока нет/);
  assert.match(page, /data-available="false"/);
  assert.match(page, /id="launchButton"/);
  assert.doesNotMatch(page, /id="launchButton"[^>]*disabled/);
  assert.match(page, /public host pool/i);
});

test("owner preview remains responsive and keyboard discoverable", () => {
  assert.match(page, /class="owner-preview-link"/);
  assert.match(page, /id="ownerPreviewStatus"/);
  assert.match(page, /target="_blank" rel="noopener noreferrer"/);
  assert.match(styles, /\.owner-preview-card/);
  assert.match(styles, /@media \(max-width: 620px\)[\s\S]*\.owner-preview-card/);
  assert.match(styles, /\.owner-preview-link:focus-visible|\.owner-preview-link:hover/);
});

test("all supported locales translate the owner preview", () => {
  for (const locale of ["uk", "ru", "fr", "zh"]) {
    const dictionary = JSON.parse(fs.readFileSync(
      path.join(root, "data/translations", locale + ".json"),
      "utf8",
    ));
    assert.ok(dictionary["Temporary Ubuntu desktop is online"], locale + " title");
    assert.ok(dictionary["Open active desktop"], locale + " link");
  }
});
