// Automatische Tests der Oberfläche gegen einen Schein-CT-Server (tests/fake_ct.py).
// Start: npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const APP = "http://127.0.0.1:8765/";
const CT_PORT = 8799;
const CT = `http://127.0.0.1:${CT_PORT}`;
const procs = [];
let browser;

function start(args) {
  const p = spawn("python3", args, { env: { ...process.env, CTG_NO_BROWSER: "1" }, stdio: "pipe" });
  procs.push(p);
  return p;
}

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error("Nicht erreichbar: " + url);
}

async function openApp() {
  const page = await browser.newPage({ viewport: { width: 1250, height: 800 } });
  page.errors = [];
  // Verstöße gegen die Content-Security-Policy erscheinen als Konsolenmeldung
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) page.errors.push(m.text());
  });
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.goto(APP);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("ctg_welcome_v10", "1");
  });
  await page.reload();
  return page;
}

async function connect(page, token = "test-token") {
  await page.fill("#base", CT);
  await page.fill("#token", token);
  await page.click("#connect");
}

async function connected(page) {
  await connect(page);
  await page.waitForSelector("#app:not(.hidden)");
}

// Filterbereich aufklappen (startet zugeklappt)
async function openFilters(page) {
  if ((await page.getAttribute("#filterToggle", "aria-expanded")) !== "true") await page.click("#filterToggle");
}

const text = async (page, sel) => ((await page.textContent(sel)) || "").replace(/\s+/g, " ").trim();

before(async () => {
  start(["tests/fake_ct.py", String(CT_PORT)]);
  start(["python/ct_gruppenhierarchie.py"]);
  await waitFor(CT + "/_test/requests");
  await waitFor(APP + "version");
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  for (const p of procs) p.kill();
});

test("Verbindung lädt alle Gruppen und zeigt die Statistik", async () => {
  const page = await openApp();
  await connected(page);
  const stats = await text(page, "#stats");
  assert.match(stats, /47 \/ 48 Gruppen/); // beim Start nur aktive Gruppen
  assert.match(stats, /3 Gruppenstämme/);
  assert.match(stats, /2 mit mehreren Obergruppen/);
  assert.match(await text(page, "#user"), /Test Nutzer/);
  assert.ok(await page.isVisible("#refresh"), "↻ sichtbar");
  assert.deepEqual(page.errors, []);
});

test("Anmeldefenster zeigt die Anleitung zum Login-Token", async () => {
  const page = await openApp();
  assert.ok(await page.isVisible("#tokenHelp"));
  const t = await text(page, "#tokenHelp");
  assert.match(t, /Mein Profil/);
  assert.match(t, /Login-Token anzeigen/);
  assert.doesNotMatch(t, /ChurchTools/);
});

test("Falscher Token zeigt eine verständliche Meldung und keine Daten", async () => {
  const page = await openApp();
  await connect(page, "falsch");
  await page.waitForFunction(() => document.getElementById("msg").textContent.startsWith("✗"));
  assert.match(await text(page, "#msg"), /Anmeldung fehlgeschlagen/);
  assert.equal(await page.isVisible("#app"), false);
});

test("Statistik richtet sich nach Filter und Suche", async () => {
  const page = await openApp();
  await connected(page);
  const stats = () =>
    page.evaluate(() => [...document.querySelectorAll("#stats span")].map((s) => s.textContent));
  assert.deepEqual(await stats(), [
    "47 / 48 Gruppen",
    "46 hierarchisch",
    "1 alleinstehend",
    "3 Gruppenstämme",
    "2 mit mehreren Obergruppen",
    "46 Beziehungen",
  ]);
  await openFilters(page);
  await page.fill("#search", "Füll01");
  assert.deepEqual(await stats(), [
    "1* / 48 Gruppen",
    "1 hierarchisch",
    "0 alleinstehend",
    "1 Gruppenstämme",
    "0 mit mehreren Obergruppen",
    "1 Beziehungen",
  ]);
  await page.fill("#search", "");
  await page.check("#multiF");
  assert.deepEqual(await stats(), [
    "2* / 48 Gruppen",
    "2 hierarchisch",
    "0 alleinstehend",
    "3 Gruppenstämme",
    "2 mit mehreren Obergruppen",
    "4 Beziehungen",
  ]);
});

test("Content-Security-Policy ist gesetzt und blockiert nichts im normalen Ablauf", async () => {
  const page = await openApp();
  const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', "content");
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  await connected(page);
  await page.click("#tabVis");
  await page.click("#tabMulti");
  await page.click("#tabList");
  await page.locator('#tree li[data-gid="5"][data-pid="2"] > .multi .jump').click();
  assert.deepEqual(page.errors, []);
});

test("Außerhalb der Extension erscheint kein Beta-Hinweis", async () => {
  const page = await openApp();
  await page.evaluate(() => document.getElementById("aboutBtn").click());
  assert.equal(await page.locator("#about").isVisible(), true);
  assert.equal(await page.locator("#betaNote").isVisible(), false);
  assert.equal(await page.locator("#extPrivacy").isVisible(), false);
  assert.match(await text(page, "#about"), /vom Nutzer angegebenen CT-Instanz/);
});

test("Unverschlüsselte Adressen (http://) werden abgelehnt", async () => {
  const page = await openApp();
  await page.fill("#base", "http://example.org");
  await page.fill("#token", "test-token");
  await page.click("#connect");
  await page.waitForFunction(() => document.getElementById("msg").textContent.startsWith("✗"));
  assert.match(await text(page, "#msg"), /mit https:\/\/ angeben/);
  assert.equal(await page.isVisible("#app"), false);
  // auch der lokale Server lehnt sie ab
  const r = await fetch(APP + "ct", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ base: "http://example.org", path: "/whoami", token: "x" }),
  });
  assert.match((await r.json()).error, /https/);
});

test("Nicht sichtbare Obergruppe erscheint als ausgegrauter 🔒-Platzhalter ohne Link", async () => {
  const page = await openApp();
  await connected(page);
  const ph = page.locator('#tree li[data-gid="99"] > .locked');
  assert.match(await ph.textContent(), /🔒 Leitung geheim/);
  assert.equal(await page.locator('#tree li[data-gid="99"] > a').count(), 0);
});

test("Mehrfachzuordnungen: Hinweis, Filter und Arbeitsliste", async () => {
  const page = await openApp();
  await connected(page);
  assert.match(await text(page, '#tree li[data-gid="5"][data-pid="2"] > .multi'), /auch unter: C/);
  assert.match(await text(page, '#tree li[data-gid="6"][data-pid="5"] > .dup'), /mehrfach über X/);
  await openFilters(page);
  await page.check("#multiF");
  assert.match(await text(page, "#stats"), /^2\* \/ 48 Gruppen/);
  await page.click("#tabMulti");
  assert.equal(await text(page, "#multiCount"), "2 Gruppen");
  assert.match(await text(page, "#multiList"), /A › B › X/);
});

test("Sprung zur Obergruppe und schrittweise zurück", async () => {
  const page = await openApp();
  await connected(page);
  await page.click("#tabList");
  await page.locator('#tree li[data-gid="5"][data-pid="2"] > .multi .jump').click();
  assert.match(await text(page, '#tree li[data-gid="3"] .backinline'), /zurück zu X/);
  await page.locator('#tree li[data-gid="7"][data-pid="3"] > .multi .jump').click();
  assert.match(await text(page, '#tree li[data-gid="99"] .backinline'), /zurück zu Z/);
  await page.click(".backinline");
  assert.match(await text(page, '#tree li[data-gid="3"] .backinline'), /zurück zu X/);
  await page.click(".backinline");
  assert.equal(await page.locator(".backinline").count(), 0);
  await page.waitForSelector('#tree li[data-gid="5"][data-pid="2"].flash');
});

test("Startansicht: Visualisierung horizontal, Reiter links, Status „aktiv“", async () => {
  const page = await openApp();
  await page.evaluate(() => localStorage.setItem("ctv10", JSON.stringify({ mode: "vertical", status: "" })));
  await page.reload();
  await connected(page);
  const tabs = await page.evaluate(() => [...document.querySelectorAll(".tabs .tab")].map((b) => b.id));
  assert.deepEqual(tabs, ["tabVis", "tabList", "tabMulti"]);
  assert.ok(await page.isVisible("#visPane"));
  assert.equal(await page.isVisible("#listPane"), false);
  assert.match(await page.getAttribute("#forest", "class"), /horizontal/);
  assert.match(await page.locator("#status option:checked").textContent(), /^aktiv/);
  assert.equal(await page.locator('#soloForest [data-gid="8"]').count(), 0, "beendete Gruppe ausgefiltert");
  // „Alle Gruppenstatus“ zeigt auch die beendete Gruppe; Zurücksetzen stellt „aktiv“ wieder her
  await openFilters(page);
  await page.selectOption("#status", "");
  assert.equal(await page.locator('#soloForest [data-gid="8"]').count(), 1);
  // „Alle Filter zurücksetzen“ zeigt wirklich alle Gruppen, auch nicht aktive
  await page.selectOption("#status", { label: "aktiv (47)" });
  await page.click("#reset");
  assert.match(await text(page, "#stats"), /^48 \/ 48 Gruppen/);
});

test("Zoom: Start auf ganze Breite, Knöpfe, Strg+Mausrad, Ziehen, zwei Finger, Filter passt neu ein", async () => {
  const page = await openApp();
  await page.setViewportSize({ width: 900, height: 800 }); // schmal, damit eingepasst werden muss (unter 800 px stapeln sich die Stämme)
  await connected(page);
  const zoom = () => page.evaluate(() => ZOOM);
  const area = page.locator("#visPane .visual-area").first();
  const masse = () =>
    page.evaluate(() => {
      const a = document.getElementById("forest").parentElement;
      return { breitePasst: a.scrollWidth <= a.clientWidth + 1, hoehePasst: a.scrollHeight <= a.clientHeight + 1 };
    });
  // beim Start auf die Breite eingepasst; nach unten wird gescrollt
  assert.deepEqual(await masse(), { breitePasst: true, hoehePasst: false });
  const start = await zoom();
  assert.ok(start < 1, "herausgezoomt");
  assert.match(await text(page, "#zoomVal"), /^\d+ %$/);
  await page.click("#zoomIn");
  assert.ok((await zoom()) > start);
  await page.click("#zoomIn");
  await page.click("#zoomIn");
  await page.click("#zoomOut");
  const z = await zoom();
  // Strg + Mausrad zoomt, Mausrad allein nicht
  const box = await area.boundingBox();
  await page.mouse.move(box.x + 200, box.y + 200);
  await page.mouse.wheel(0, 100);
  assert.equal(await zoom(), z);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -200);
  await page.keyboard.up("Control");
  assert.ok((await zoom()) > z, "Strg+Mausrad zoomt hinein");
  // Ziehen verschiebt die Ansicht (bei 100 %, damit es etwas zu verschieben gibt)
  await page.evaluate(() => {
    setZoom(1);
    const a = document.getElementById("forest").parentElement;
    a.scrollLeft = 300;
    a.scrollTop = 300;
  });
  const vorher = await page.evaluate(() => document.getElementById("forest").parentElement.scrollTop);
  // Bereich ins Bild holen, damit Start- und Endpunkt sichtbar sind
  await page.evaluate(() => document.getElementById("forest").parentElement.scrollIntoView({ block: "start" }));
  const b2 = await area.boundingBox();
  await page.mouse.move(b2.x + 300, b2.y + 150);
  await page.mouse.down();
  await page.mouse.move(b2.x + 200, b2.y + 100, { steps: 5 });
  await page.mouse.up();
  const nachher = await page.evaluate(() => document.getElementById("forest").parentElement.scrollTop);
  assert.equal(nachher, vorher + 50, "nach oben ziehen zeigt weiter unten liegende Gruppen");
  // „Ganzer Stamm“ zoomt wieder auf alles
  await page.click("#zoomFit");
  assert.equal(await zoom(), start);
  // zwei Finger auseinander zoomen hinein
  await page.evaluate(() => {
    const a = document.getElementById("forest").parentElement,
      r = a.getBoundingClientRect(),
      t = (id, x) => new Touch({ identifier: id, target: a, clientX: r.left + x, clientY: r.top + 100 });
    a.dispatchEvent(new TouchEvent("touchstart", { touches: [t(1, 100), t(2, 200)], bubbles: true }));
    a.dispatchEvent(new TouchEvent("touchmove", { touches: [t(1, 50), t(2, 250)], bubbles: true, cancelable: true }));
    a.dispatchEvent(new TouchEvent("touchend", { touches: [], bubbles: true }));
  });
  assert.ok((await zoom()) > start * 1.5, "zwei Finger zoomen hinein");
  // Filter ändern → Zoom wird für das neue Ergebnis wieder auf die Breite eingepasst
  await openFilters(page);
  await page.check("#multiF");
  assert.ok((await zoom()) <= 1);
  assert.equal((await masse()).breitePasst, true);
  assert.notEqual(await zoom(), 2, "nicht mehr hineingezoomt");
  assert.deepEqual(page.errors, []);
});

test("Filterbereich: zugeklappt mit Anzeige der wirksamen Filter, Zustand wird gemerkt", async () => {
  const page = await openApp();
  await connected(page);
  assert.equal(await page.isVisible("#filterBody"), false, "beim ersten Start zugeklappt");
  assert.equal(await text(page, "#filterSummary"), "(1 aktiv: Status: aktiv)");
  await page.click("#filterToggle");
  assert.ok(await page.isVisible("#search"));
  assert.equal(await text(page, "#filterSummary"), "", "aufgeklappt: Filter stehen als Chips da");
  await page.fill("#search", "Füll");
  await page.check("#multiF");
  await page.click("#filterToggle");
  assert.match(await text(page, "#filterSummary"), /^\(3 aktiv: Suche: Füll, Status: aktiv, Nur Mehrfachzuordnung\)$/);
  // aufgeklappt verlassen → beim nächsten Start aufgeklappt
  await page.click("#filterToggle");
  await page.reload();
  await connected(page);
  assert.ok(await page.isVisible("#filterBody"));
});

test("Ein/Aus-Filter Mehrfachzuordnung und Zusatzinfos ausblenden", async () => {
  const page = await openApp();
  await connected(page);
  await openFilters(page);
  assert.equal(await page.getAttribute("#multiF", "type"), "checkbox");
  assert.equal(await text(page, "#multiCount2"), "(2)");
  await page.check("#multiF");
  assert.match(await text(page, "#stats"), /^2\* \/ 48 Gruppen/);
  await page.uncheck("#multiF");
  assert.match(await text(page, "#stats"), /^47 \/ 48 Gruppen/);
  // Zusatzinfos: standardmäßig sichtbar, ausblendbar, Einstellung bleibt nach Neuladen
  const meta = page.locator('#forest .stem-title[data-gid="1"] .vmeta.info');
  assert.ok(await meta.isVisible());
  await page.uncheck("#showMeta");
  assert.equal(await meta.isVisible(), false);
  await page.click("#tabList");
  assert.equal(await page.locator("#tree .badge").first().isVisible(), false);
  await page.reload();
  await connected(page);
  assert.equal(await page.isChecked("#showMeta"), false);
  assert.equal(await page.locator('#forest .stem-title[data-gid="1"] .vmeta.info').isVisible(), false);
});

test("Anordnung: Statistik oben, dann Filter, dann Reiter mit Werkzeugen direkt über den Gruppenstämmen", async () => {
  const page = await openApp();
  await connected(page);
  assert.equal(await text(page, "#app > .card:first-child .card-title"), "Statistik");
  const reihenfolge = await page.evaluate(() =>
    [...document.querySelectorAll("#app > *")].map((e) => e.id || e.className.split(" ").pop()),
  );
  assert.ok(reihenfolge.indexOf("filters-card") < reihenfolge.indexOf("viewbar"));
  assert.ok(reihenfolge.indexOf("viewbar") < reihenfolge.indexOf("visPane"));
  assert.equal(await page.locator(".viewbar .tools #expand").count(), 1, "Werkzeuge bei den Gruppenstämmen");
  // „Zusatzinfos anzeigen“ sitzt bei den Gruppenstämmen, nicht im Filter
  assert.equal(await page.locator("#filterBody #showMeta").count(), 0);
  assert.equal(await page.locator("#visPane .visual-tools #showMeta").count(), 1);
});

test("Visualisierung ist aufgeklappt und zeigt alleinstehende Gruppen", async () => {
  const page = await openApp();
  await connected(page);
  await page.click("#tabVis");
  const closed = await page.locator('#forest [data-v]:text-is("+")').count();
  assert.equal(closed, 0);
  assert.equal(await text(page, "#visSoloCount"), "1 Gruppe");
});

test("Gruppenstämme und alleinstehende Gruppen zeigen Typ, Status und Sichtbarkeit", async () => {
  const page = await openApp();
  await connected(page);
  await page.click("#tabVis");
  assert.match(
    await text(page, '#forest .stem-title[data-gid="1"] .vmeta'),
    /Kleingruppe · aktiv · Intern/,
  );
  assert.match(
    await text(page, '#forest .stem-title[data-gid="99"] .vmeta'),
    /Keine Berechtigung · ID 99/,
  );
  assert.match(
    await text(page, '#soloForest .stem-title[data-gid="4"] .vmeta'),
    /Kleingruppe · aktiv · Intern/,
  );
});

test("Trennen löscht alle geladenen Daten und den Token", async () => {
  const page = await openApp();
  await connected(page);
  await page.click("#settingsBtn");
  await page.click("#disconnect");
  assert.equal(await page.inputValue("#token"), "");
  const leer = await page.evaluate(() =>
    ["tree", "forest", "multiList", "user", "stats"].every(
      (id) => document.getElementById(id).innerHTML === "",
    ),
  );
  assert.ok(leer, "Anzeigen geleert");
  assert.equal(await page.isVisible("#refresh"), false);
});

test("Sitzungs-Timeout: Warnung nach 58 Minuten, Löschen nach 60 Minuten", async () => {
  const page = await openApp();
  await connected(page);
  await page.evaluate(() => {
    lastAct = Date.now() - 58.5 * 60e3;
    idleCheck();
  });
  assert.ok(await page.isVisible("#idleWarn"));
  await page.evaluate(() => {
    lastAct = Date.now() - 61 * 60e3;
    idleCheck();
  });
  assert.equal(await page.isVisible("#app"), false);
  assert.match(await text(page, "#msg"), /Inaktivität/);
});

test("Design: Hell, Dunkel und Automatisch, wird gemerkt, Druck immer hell", async () => {
  const page = await openApp();
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  // Start: Hell, wie bisher
  assert.equal(await page.inputValue("#design"), "light");
  assert.equal(await theme(), "light");
  assert.equal(await bg(), "rgb(246, 248, 250)");
  // Dunkel
  await page.selectOption("#design", "dark");
  assert.equal(await theme(), "dark");
  assert.equal(await bg(), "rgb(34, 39, 46)");
  // bleibt nach dem Neuladen erhalten
  await page.reload();
  assert.equal(await page.inputValue("#design"), "dark");
  assert.equal(await theme(), "dark");
  // Drucken immer hell, danach wieder dunkel
  await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
  assert.equal(await theme(), "light");
  await page.evaluate(() => dispatchEvent(new Event("afterprint")));
  assert.equal(await theme(), "dark");
  // Automatisch folgt dem Betriebssystem
  await page.selectOption("#design", "auto");
  await page.emulateMedia({ colorScheme: "light" });
  assert.equal(await theme(), "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("Saison-Design: Bilder des Kirchenjahres nach Datum, hell und dunkel", async () => {
  async function seasonPage(date) {
    const page = await browser.newPage({ viewport: { width: 1250, height: 800 } });
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(e.message));
    page.on("console", (m) => {
      if (/Content Security Policy/i.test(m.text())) page.errors.push(m.text());
    });
    await page.clock.install({ time: new Date(date) });
    await page.clock.resume();
    await page.goto(APP);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem("ctg_welcome_v10", "1");
      localStorage.setItem("ctg_design", "season"); // Wahl aus v1.2: wird Dunkel mit Haken
    });
    await page.reload();
    return page;
  }
  const info = (page) =>
    page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      season: document.documentElement.dataset.season,
      lit: document.querySelectorAll(".season-wreath i.lit").length,
      candles: document.querySelectorAll(".season-wreath i").length,
      label: document.querySelector(".season-wreath span")?.textContent,
      land: !!document.querySelector(".season-land svg"),
      flakes: document.querySelectorAll(".season-snow i").length,
      bg: getComputedStyle(document.body).backgroundColor,
      head: getComputedStyle(document.querySelector("header")).backgroundImage,
      stars: !!document.querySelector(".season-stars")?.offsetParent,
    }));

  // 2. Advent 2026: zwei von vier Kerzen brennen, Schnee fällt
  let page = await seasonPage("2026-12-09T10:00:00");
  assert.equal(await page.inputValue("#design"), "dark");
  assert.equal(await page.isChecked("#seasonOn"), true);
  assert.equal(await page.evaluate(() => localStorage.getItem("ctg_season")), "an");
  let i = await info(page);
  assert.equal(i.theme, "dark");
  assert.equal(i.season, "advent");
  assert.equal(i.candles, 4);
  assert.equal(i.lit, 2);
  assert.equal(i.label, "2. Advent");
  assert.equal(i.land, false);
  assert.ok(i.flakes > 0);
  assert.equal(i.bg, "rgb(15, 24, 48)");
  // Drucken: hell und ohne Deko
  await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
  i = await info(page);
  assert.equal(i.theme, "light");
  assert.equal(await page.locator(".season-snow").isVisible(), false);
  await page.evaluate(() => dispatchEvent(new Event("afterprint")));
  assert.equal((await info(page)).theme, "dark");
  // Helle Fassung: heller Himmel, Kranz bleibt, keine Sterne
  await page.selectOption("#design", "light");
  i = await info(page);
  assert.equal(i.theme, "light");
  assert.equal(i.season, "advent");
  assert.equal(i.lit, 2);
  assert.equal(i.bg, "rgb(246, 248, 250)");
  assert.match(i.head, /gradient/);
  assert.equal(i.stars, false);
  // bleibt nach dem Neuladen erhalten
  await page.reload();
  assert.equal(await page.isChecked("#seasonOn"), true);
  assert.equal((await info(page)).theme, "light");
  assert.deepEqual(page.errors, []);
  await page.close();

  const scene = (page) =>
    page.evaluate(() => ({
      scene: document.documentElement.dataset.scene,
      svg: !!document.querySelector("header .season-scene svg"),
      headerH: document.querySelector("header").getBoundingClientRect().height,
      // Titel und Knöpfe liegen über dem Bild (eigene Ebene)
      titleOnTop: getComputedStyle(document.querySelector("header h1")).zIndex === "1",
    }));

  // Weihnachten (24.12.–6.1.): eigenes Bild (die Weisen), kein Schnee, eigene Farben
  page = await seasonPage("2026-12-28T10:00:00");
  i = await info(page);
  let sc = await scene(page);
  assert.equal(i.season, "weihnachten");
  assert.equal(sc.scene, "weihnachten");
  assert.equal(sc.svg, true);
  assert.ok(sc.headerH >= 120);
  assert.equal(sc.titleOnTop, true, "Titel liegt über dem Bild");
  assert.equal(i.candles + i.flakes, 0);
  assert.equal(i.land, false);
  assert.equal(i.bg, "rgb(22, 19, 42)");
  // helle Fassung mit eigenen Farben
  await page.selectOption("#design", "light");
  i = await info(page);
  assert.equal(i.theme, "light");
  assert.equal(i.bg, "rgb(251, 247, 239)");
  assert.equal((await scene(page)).svg, true);
  assert.deepEqual(page.errors, []);
  await page.close();

  // Winter ab 7.1.: Kinder auf dem Schlitten
  page = await seasonPage("2027-01-10T10:00:00");
  i = await info(page);
  assert.equal(i.season, "winter");
  assert.equal(i.land, true);
  assert.equal((await scene(page)).svg, false);
  assert.equal(await page.locator(".season-land").isVisible(), true);
  assert.deepEqual(page.errors, []);
  await page.close();

  // Advent ohne Kerze: ab dem Montag nach dem Volkstrauertag (2026: 16.11.), Bild Dämmerung
  page = await seasonPage("2026-11-20T10:00:00");
  i = await info(page);
  assert.equal(i.season, "advent");
  assert.equal((await scene(page)).svg, true);
  assert.equal(i.candles, 4);
  assert.equal(i.lit, 0);
  assert.equal(i.label, "Bald ist Advent");
  assert.equal(i.flakes, 0);
  assert.deepEqual(page.errors, []);
  await page.close();

  // Heiligabend am 4. Advent (2028): Weihnachtsbild und Kranz mit vier Kerzen
  page = await seasonPage("2028-12-24T10:00:00");
  i = await info(page);
  assert.equal(i.season, "weihnachten");
  assert.equal(i.lit, 4);
  assert.equal(i.label, "4. Advent");
  await page.close();

  // Karfreitag: Kreuze, gedämpfte Farben
  page = await seasonPage("2027-03-26T10:00:00");
  i = await info(page);
  assert.equal(i.season, "ostern");
  assert.equal((await scene(page)).scene, "karfreitag");
  assert.equal(i.bg, "rgb(13, 13, 18)");
  assert.deepEqual(page.errors, []);
  await page.close();

  // Frühling: Blumenwiese bei Nacht
  page = await seasonPage("2027-06-15T10:00:00");
  i = await info(page);
  assert.equal(i.theme, "dark");
  assert.equal(i.season, "fruehling");
  assert.equal(i.bg, "rgb(18, 26, 36)");
  assert.deepEqual(page.errors, []);
  await page.uncheck("#seasonOn");
  i = await info(page);
  assert.equal(i.season, undefined);
  assert.equal((await scene(page)).svg, false);
  assert.equal(i.bg, "rgb(34, 39, 46)", "ohne Haken wieder normales Dunkel");
  await page.close();
  // Haken aus entfernt die Deko, Hell/Dunkel bleibt
  page = await seasonPage("2026-12-09T10:00:00");
  await page.uncheck("#seasonOn");
  i = await info(page);
  assert.equal(i.theme, "dark");
  assert.equal(i.season, undefined);
  assert.equal(i.flakes + i.candles, 0);
  assert.equal(await page.evaluate(() => localStorage.getItem("ctg_season")), "aus");
  await page.close();
});

test("Meeresrauschen: nur mit Haken, nur im Sommer, ruht ohne Haken", async () => {
  let $page;
  async function pageAm(date, meer) {
    const page = await browser.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(e.message));
    await page.clock.install({ time: new Date(date) });
    await page.clock.resume();
    await page.goto(APP);
    await page.evaluate((meer) => {
      localStorage.clear();
      localStorage.setItem("ctg_welcome_v10", "1");
      localStorage.setItem("ctg_season", "an");
      if (meer) localStorage.setItem("ctg_meer", meer);
    }, meer);
    await page.reload();
    await page.evaluate(() => document.getElementById("modal")?.classList.add("hidden"));
    $page = page;
    return page;
  }
  const ton = () => $page.evaluate(() => (typeof sea === "object" && sea ? sea.ctx.state : "keiner"));
  const oeffne = async () => {
    await $page.click("#settingsBtn");
    await $page.waitForSelector("#seaSound", { state: "visible" });
  };

  // Sommer, Haken anfangs aus: kein Ton
  let page = await pageAm("2027-07-20T10:00:00");
  assert.equal(await page.isChecked("#seaSound"), false);
  assert.equal(await ton(), "keiner");
  // Haken an: Rauschen läuft und wird gemerkt
  await oeffne();
  await page.check("#seaSound");
  await page.waitForFunction(() => sea && sea.ctx.state === "running");
  assert.equal(await page.evaluate(() => localStorage.getItem("ctg_meer")), "an");
  // Haken aus: Rauschen ruht
  await page.uncheck("#seaSound");
  await page.waitForFunction(() => sea.ctx.state === "suspended");
  assert.equal(await page.evaluate(() => localStorage.getItem("ctg_meer")), "aus");
  // Ohne Saison-Design ist der Haken gesperrt und es bleibt still
  await page.check("#seaSound");
  await page.waitForFunction(() => sea.ctx.state === "running");
  await page.uncheck("#seasonOn");
  await page.waitForFunction(() => sea.ctx.state === "suspended");
  assert.equal(await page.isDisabled("#seaSound"), true);
  assert.deepEqual(page.errors, []);
  await page.close();

  // Außerhalb des Sommers bleibt es trotz Haken still
  page = await pageAm("2027-10-05T10:00:00", "an");
  assert.equal(await page.isChecked("#seaSound"), true);
  assert.equal(await ton(), "keiner");
  await page.close();
});

test("Lokaler Server lehnt Anfragen fremder Webseiten ab", async () => {
  const r = await fetch(APP + "ct", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: "{}",
  });
  assert.equal(r.status, 403);
  const r2 = await fetch(APP + "ct", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "{}",
  });
  assert.equal(r2.status, 403);
});

test("Die App greift nur lesend auf CT zu", async () => {
  const reqs = await (await fetch(CT + "/_test/requests")).json();
  assert.ok(reqs.length > 0, "es gab Anfragen an CT");
  const nichtLesend = reqs.filter((r) => !["GET", "OPTIONS"].includes(r.method));
  assert.deepEqual(nichtLesend, []);
});
