// Click-Dummy (docs/clickdummy.html): läuft ohne Server und ohne CT, sendet nichts nach außen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const DATEI = resolve("docs/clickdummy.html");

test("Click-Dummy: Bezeichnung „CT“, keine fremden Adressen", () => {
  const html = readFileSync(DATEI, "utf8");
  const ct = html.match(/ChurchTools[^<]{0,20}/g) || [];
  assert.deepEqual(ct, ["ChurchTools Innovations GmbH."], "nur der Firmenname");
  const urls = (html.match(/https?:\/\/[^\s"'<)]+/g) || []).filter((u) => !u.startsWith("https://github.com/tihohub/ctgruppenhierarchie"));
  assert.deepEqual(urls, []);
});

test("Click-Dummy: öffnet per Datei, zeigt Beispieldaten, keine Anfragen nach außen", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const fehler = [],
      fremd = [];
    page.on("pageerror", (e) => fehler.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith("file:")) fremd.push(r.url());
    });
    await page.goto(pathToFileURL(DATEI).href);
    assert.match(await page.textContent("#stats"), /Gruppen/);
    assert.ok((await page.locator("#forest .stem").count()) > 0, "Gruppenstämme sichtbar");
    await page.click("#filterToggle");
    await page.check("#multiF");
    assert.match(await page.textContent("#filterSummary + *, #chips"), /Nur Mehrfachzuordnung/);
    await page.click("#tabList");
    assert.ok(await page.isVisible("#tree"));
    assert.deepEqual(fehler, []);
    assert.deepEqual(fremd, []);
  } finally {
    await browser.close();
  }
});
