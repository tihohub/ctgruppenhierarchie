// Tests der CT-Extension: Der Schein-CT bettet die gebaute index.html so ein wie CT
// (nur der Inhalt, <base href="/">, eigene Menüleiste); Anmeldung über ein Sitzungs-Cookie.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const CT_PORT = 8794;
const CT = `http://127.0.0.1:${CT_PORT}`;
const EXT = CT + "/ccm/gruppenhierarchie1/";
let ct, browser;

before(async () => {
  execFileSync("python3", ["tools/build_extension.py", "v0.1"]);
  ct = spawn("python3", ["tests/fake_ct.py", String(CT_PORT)], {
    env: { ...process.env, CTG_EXT_DIR: "dist/extension" },
    stdio: "pipe",
  });
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(CT + "/_test/requests");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  ct?.kill();
});

async function openExtension(angemeldet = true) {
  const ctx = await browser.newContext();
  if (angemeldet) await ctx.addCookies([{ name: "ct_session", value: "angemeldet", url: CT }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) errors.push(m.text());
  });
  await page.goto(EXT);
  return { page, errors };
}

test("ZIP enthält index.html und assets/ direkt im Wurzelverzeichnis, mit absoluten Pfaden", () => {
  const names = execFileSync("python3", [
    "-c",
    "import zipfile,sys;print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))",
    "dist/ct-gruppenhierarchie-extension-0.1.zip",
  ])
    .toString()
    .trim()
    .split("\n");
  assert.deepEqual(names.sort(), ["assets/app.js", "assets/style.css", "index.html"]);
  const index = readFileSync("dist/extension/index.html", "utf8");
  // Versionsnummer an den Verweisen: nach einem Update lädt der Browser die neuen Dateien
  assert.match(index, /href="\/ccm\/gruppenhierarchie1\/assets\/style\.css\?v=v0\.1"/);
  assert.match(index, /src="\/ccm\/gruppenhierarchie1\/assets\/app\.js\?v=v0\.1"/);
  assert.doesNotMatch(index, /<iframe|<style/);
  assert.match(readFileSync("dist/extension/assets/app.js", "utf8"), /v0\.1/);
});

test("Extension lädt sofort mit der CT-Anmeldung, ohne Token", async () => {
  const { page, errors } = await openExtension();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  assert.match(await page.locator("#ctgh #stats").textContent(), /47 \/ 48 Gruppen/);
  assert.equal(await page.locator("#token").isVisible(), false);
  // Einstellungen gibt es, sie enthalten in der Extension nur das Design
  assert.equal(await page.locator("#settingsBtn").isVisible(), true);
  assert.equal(await page.locator("#welcome").isVisible(), false);
  // Gestaltung der App ist geladen (Knöpfe in der App sind blau hinterlegt)
  const appBtn = await page
    .locator("#ctgh #tabVis")
    .evaluate((b) => getComputedStyle(b).backgroundColor);
  assert.equal(appBtn, "rgb(9, 105, 218)");
  assert.deepEqual(errors, []);
});

test("Versionsanzeige lautet „Version 0.1“ (ohne „v“)", async () => {
  const { page } = await openExtension();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  assert.equal((await page.locator("#ctgh h1 .app-version").textContent()).trim(), "Version 0.1");
});

test("Über-Dialog zeigt in der Extension den Beta-Hinweis und den eigenen Datenschutz-Text", async () => {
  const { page } = await openExtension();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  await page.click("#ctgh #aboutBtn");
  assert.equal(await page.locator("#betaNote").isVisible(), true);
  assert.match(await page.locator("#betaNote").textContent(), /Beta-Funktion ohne\s+Support/);
  assert.equal(await page.locator("#extPrivacy").isVisible(), true);
  const about = (await page.locator("#about").innerText()).replace(/\s+/g, " ");
  assert.match(about, /von eurer CT-Instanz ausgeliefert/);
  assert.doesNotMatch(about, /vom Nutzer angegebenen CT-Instanz|GitHub Pages/);
});

test("Gestaltung der App verändert die CT-Seite nicht", async () => {
  const { page } = await openExtension();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  const ct = await page.evaluate(() => {
    const cs = (sel) => getComputedStyle(document.querySelector(sel));
    return {
      btn: cs("#ct-nav .ct-btn").backgroundColor,
      h1: cs("#ct-nav .ct-title").fontSize,
      body: cs("body").backgroundColor,
      bodyMargin: cs("body").margin,
    };
  });
  assert.notEqual(ct.btn, "rgb(9, 105, 218)", "CT-Knopf darf nicht unsere Farbe bekommen");
  assert.equal(ct.h1, "32px", "CT-Überschrift behält die Standardgröße");
  assert.equal(ct.body, "rgba(0, 0, 0, 0)", "CT-Seitenhintergrund unverändert");
  assert.equal(ct.bodyMargin, "8px", "CT-Seitenrand unverändert");
});

// CT setzt Hell/Dunkel als Klasse am <body> und merkt sich die Wahl unter „theme“
// (light, dark oder system). So schaltet der Test „in CT“ um:
async function ctModus(page, theme) {
  await page.evaluate((t) => {
    localStorage.setItem("theme", t);
    const dark =
      t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.body.classList.toggle("dark", dark);
    document.body.classList.toggle("light", !dark);
  }, theme);
}
const appTheme = (page) => page.evaluate(() => document.getElementById("ctgh").dataset.theme);
// wartet kurz, bis die App nachgezogen hat (Wechsel kommen als Ereignis)
async function erwarteTheme(page, theme, msg) {
  await page
    .waitForFunction((t) => document.getElementById("ctgh").dataset.theme === t, theme, {
      timeout: 2000,
    })
    .catch(() => {});
  assert.equal(await appTheme(page), theme, msg);
}

test("Extension: dunkles Design färbt nur den App-Bereich, CT bleibt unverändert", async () => {
  const { page, errors } = await openExtension();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  await page.click("#settingsBtn");
  assert.equal(await page.locator("#seasonOn").isVisible(), true);
  assert.equal(await page.locator("#connect").isVisible(), false);
  assert.equal(await page.locator("#base").isVisible(), false);
  await ctModus(page, "dark");
  await erwarteTheme(page, "dark");
  const farben = await page.evaluate(() => ({
    app: getComputedStyle(document.getElementById("ctgh")).backgroundColor,
    theme: document.getElementById("ctgh").dataset.theme,
    html: document.documentElement.dataset.theme,
    body: getComputedStyle(document.body).backgroundColor,
  }));
  assert.equal(farben.theme, "dark");
  assert.equal(farben.app, "rgb(34, 39, 46)");
  assert.equal(farben.html, undefined, "Design-Kennzeichen nur am App-Bereich");
  assert.equal(farben.body, "rgba(0, 0, 0, 0)", "CT-Seitenhintergrund unverändert");
  assert.deepEqual(errors, []);
});

test("Extension: nur der Haken „Saison-Design“, Hell/Dunkel kommt aus CT", async () => {
  const { page } = await openExtension();
  await page.evaluate(() => localStorage.setItem("ctg_design", "season")); // alte Wahl aus v1.2
  await page.reload();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  await page.click("#settingsBtn");
  assert.equal(await page.locator("#design").isVisible(), false, "keine Auswahl Hell/Dunkel");
  assert.equal(await page.locator("#designCt").isVisible(), true);
  assert.equal(await page.locator("#seasonOn").isVisible(), true);
  assert.equal(await page.isChecked("#seasonOn"), true, "alte Wahl „Saison“ wird zu Haken an");
  await erwarteTheme(page, "light", "CT steht auf Hell");
});

test("Extension folgt CT: Hell, Dunkel und Systemeinstellung, ohne Neuladen", async () => {
  const { page, errors } = await openExtension();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  await ctModus(page, "dark");
  await erwarteTheme(page, "dark");
  await ctModus(page, "light");
  await erwarteTheme(page, "light");
  // Systemeinstellung: auch ein späterer Wechsel des Betriebssystems wirkt sofort
  await page.emulateMedia({ colorScheme: "light" });
  await ctModus(page, "system");
  await erwarteTheme(page, "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await erwarteTheme(page, "dark", "CT zieht hier nicht nach, die App schon");
  // nach dem Neuladen gilt die in CT gemerkte Wahl
  await page.emulateMedia({ colorScheme: "light" });
  await ctModus(page, "dark");
  await page.reload();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  await erwarteTheme(page, "dark");
  assert.deepEqual(errors, []);
});

test("Extension: CTs Linkfarbe schlägt nicht in die App durch", async () => {
  const { page } = await openExtension();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  const farbe = () =>
    page.evaluate(() => getComputedStyle(document.querySelector("#ctgh .footer a")).color);
  assert.equal(await farbe(), "rgb(9, 105, 218)", "Hell: eigene Linkfarbe statt CT-Blau");
  await ctModus(page, "dark");
  await erwarteTheme(page, "dark");
  assert.equal(
    await farbe(),
    "rgb(83, 155, 245)",
    "Dunkel: eigene Linkfarbe statt CTs hellem Blau",
  );
});

test("Extension: Saison-Deko bleibt im App-Bereich", async () => {
  const { page, errors } = await openExtension();
  await page.clock.install({ time: new Date("2026-12-09T10:00:00") });
  await page.clock.resume();
  await page.reload();
  await page.locator("#ctgh-app:not(.hidden)").waitFor();
  await page.click("#settingsBtn");
  await page.check("#seasonOn");
  const r = await page.evaluate(() => {
    const snow = document.querySelector(".season-snow");
    return {
      theme: document.getElementById("ctgh").dataset.theme,
      season: document.getElementById("ctgh").dataset.season,
      inApp: !!snow && document.getElementById("ctgh").contains(snow),
      pos: getComputedStyle(snow).position,
      wreath: !!document.querySelector("#ctgh header .season-wreath"),
      body: getComputedStyle(document.body).backgroundColor,
    };
  });
  assert.equal(r.theme, "light", "Saison in der hellen Fassung, weil CT auf Hell steht");
  assert.equal(r.season, "advent");
  assert.ok(r.inApp, "Schnee liegt im App-Bereich");
  assert.equal(r.pos, "absolute", "Schnee nur über dem App-Bereich, nicht über CT");
  assert.ok(r.wreath);
  assert.equal(r.body, "rgba(0, 0, 0, 0)", "CT-Seitenhintergrund unverändert");
  await ctModus(page, "dark");
  await erwarteTheme(page, "dark", "Saison wechselt mit CT in die dunkle Fassung");
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.getElementById("ctgh")).backgroundColor),
    "rgb(15, 24, 48)",
  );
  assert.deepEqual(errors, []);
});

test("Ohne CT-Anmeldung (Anonymous) erscheint ein verständlicher Hinweis", async () => {
  const { page } = await openExtension(false);
  await page.locator("#msg.bad").waitFor();
  assert.match(await page.locator("#msg").textContent(), /in CT neu anmelden/);
  assert.equal(await page.locator("#modal").isVisible(), true);
});

test("Die Extension greift nur lesend auf CT zu", async () => {
  const reqs = await (await fetch(CT + "/_test/requests")).json();
  assert.ok(reqs.some((r) => r.path === "/api/whoami"));
  assert.deepEqual(
    reqs.filter((r) => !["GET", "OPTIONS"].includes(r.method)),
    [],
  );
});
