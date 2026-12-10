// Tests der Datumslogik des Saison-Designs (Kirchenjahr) in web/app.js, ohne Browser.
// Geprüft wird jeder Tag der Jahre 2026–2046.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync("web/app.js", "utf8");
const teil = src.slice(
  src.indexOf("// ---- Kirchenjahr:"),
  src.indexOf("// ---- Ende Kirchenjahr ----"),
);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(
  readFileSync("web/saison-bilder.js", "utf8") +
    teil +
    "\nthis.api = { ostersonntag, kirchenjahrFeste, seasonOf, saisonBild };",
  ctx,
);
const { ostersonntag, kirchenjahrFeste, seasonOf, saisonBild } = ctx.api;

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const am = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return seasonOf(new Date(y, m - 1, d, 12));
};

// Ostersonntage laut Kalendertabelle (unabhängig nachgerechnet mit python-dateutil)
const OSTERN = {
  2026: "04-05",
  2027: "03-28",
  2028: "04-16",
  2029: "04-01",
  2030: "04-21",
  2031: "04-13",
  2032: "03-28",
  2033: "04-17",
  2034: "04-09",
  2035: "03-25",
  2036: "04-13",
  2037: "04-05",
  2038: "04-25",
  2039: "04-10",
  2040: "04-01",
  2041: "04-21",
  2042: "04-06",
  2043: "03-29",
  2044: "04-17",
  2045: "04-09",
  2046: "03-25",
};

test("Ostersonntag 2026–2046", () => {
  for (const [y, md] of Object.entries(OSTERN)) assert.equal(iso(ostersonntag(+y)), `${y}-${md}`);
});

test("Feste fallen auf den richtigen Wochentag", () => {
  for (let y = 2026; y <= 2046; y++) {
    const f = kirchenjahrFeste(y);
    for (const k of [
      "palmsonntag",
      "ostersonntag",
      "pfingstsonntag",
      "erntedank",
      "volkstrauertag",
      "advent1",
    ])
      assert.equal(f[k].getDay(), 0, `${y} ${k} ist Sonntag`);
    assert.equal(f.aschermittwoch.getDay(), 3, `${y} Aschermittwoch`);
    assert.equal(f.karfreitag.getDay(), 5, `${y} Karfreitag`);
    assert.equal(f.himmelfahrt.getDay(), 4, `${y} Himmelfahrt`);
    assert.equal(f.adventBeginn.getDay(), 1, `${y} Advent ohne Kerze beginnt montags`);
    assert.ok(f.erntedank.getMonth() === 9 && f.erntedank.getDate() <= 7, `${y} Erntedank`);
    const tage = (new Date(y, 11, 25) - f.advent1) / 864e5;
    assert.ok(tage >= 22 && tage <= 28, `${y} 1. Advent`);
  }
});

test("Jeder Tag gehört zu genau einer Phase, in fester Reihenfolge", () => {
  const folge = [
    "weihnachten",
    "winter",
    "ostern",
    "pfingsten",
    "fruehling",
    "sommer",
    "spaetsommer",
    "erntedank",
    "reformation",
    "spaetherbst",
    "advent",
    "weihnachten",
  ];
  const stationen = [
    "passion",
    "palmsonntag",
    "gruendonnerstag",
    "karfreitag",
    "karsamstag",
    "auferstehung",
    "himmelfahrt",
  ];
  for (let y = 2026; y <= 2046; y++) {
    let i = 0,
      st = 0,
      lit = 0;
    for (let d = new Date(y, 0, 1, 12); d.getFullYear() === y; d.setDate(d.getDate() + 1)) {
      const p = seasonOf(d);
      if (p.season !== folge[i]) {
        i++;
        assert.equal(p.season, folge[i], `${iso(d)}: ${p.season} statt ${folge[i]}`);
      }
      if (p.season === "ostern") {
        const n = stationen.indexOf(p.station);
        assert.ok(n === st || n === st + 1, `${iso(d)} Station ${p.station}`);
        st = n;
      }
      if (p.season === "advent") {
        assert.ok(p.lit >= lit && p.lit <= 4, `${iso(d)} Kerzen ${p.lit}`);
        lit = p.lit;
      }
    }
    assert.equal(i, folge.length - 1, `${y}: alle Phasen durchlaufen`);
    assert.equal(st, stationen.length - 1, `${y}: alle Stationen durchlaufen`);
  }
});

test("Grenzen der Phasen an Beispielen", () => {
  assert.deepEqual({ ...am("2027-01-06") }, { season: "weihnachten" });
  assert.deepEqual({ ...am("2027-01-07") }, { season: "winter" });
  assert.equal(am("2027-02-09").season, "winter"); // Faschingsdienstag
  assert.deepEqual({ ...am("2027-02-10") }, { season: "ostern", station: "passion" }); // Aschermittwoch
  assert.equal(am("2027-03-21").station, "palmsonntag");
  assert.equal(am("2027-03-25").station, "gruendonnerstag");
  assert.equal(am("2027-03-26").station, "karfreitag");
  assert.equal(am("2027-03-27").station, "karsamstag");
  assert.equal(am("2027-03-28").station, "auferstehung");
  assert.equal(am("2027-05-06").station, "himmelfahrt");
  assert.equal(am("2027-05-15").season, "ostern");
  assert.equal(am("2027-05-16").season, "pfingsten");
  assert.equal(am("2027-05-17").season, "pfingsten");
  assert.equal(am("2027-05-18").season, "fruehling");
  assert.equal(am("2027-06-20").season, "fruehling");
  assert.equal(am("2027-06-21").season, "sommer");
  assert.equal(am("2027-08-31").season, "sommer");
  assert.equal(am("2027-09-01").season, "spaetsommer");
  assert.equal(am("2027-10-02").season, "spaetsommer");
  assert.equal(am("2027-10-03").season, "erntedank"); // 1. Sonntag im Oktober
  assert.equal(am("2027-10-14").season, "erntedank");
  assert.equal(am("2027-10-15").season, "reformation");
  assert.equal(am("2027-10-31").season, "reformation");
  assert.equal(am("2027-11-01").season, "spaetherbst");
  assert.equal(am("2027-11-14").season, "spaetherbst"); // Volkstrauertag
  assert.deepEqual({ ...am("2027-11-15") }, { season: "advent", lit: 0 });
  assert.deepEqual({ ...am("2027-11-28") }, { season: "advent", lit: 1 });
  assert.deepEqual({ ...am("2027-12-19") }, { season: "advent", lit: 4 });
  assert.deepEqual({ ...am("2027-12-23") }, { season: "advent", lit: 4 });
  assert.deepEqual({ ...am("2027-12-24") }, { season: "weihnachten" });
  // Ostern spät (2038) und früh (2035); Erntedank am 1.10. (2028)
  assert.equal(am("2038-06-14").season, "pfingsten");
  assert.equal(am("2038-06-15").season, "fruehling");
  assert.equal(am("2035-02-06").season, "winter");
  assert.equal(am("2035-02-07").season, "ostern");
  assert.equal(am("2028-10-01").season, "erntedank");
});

test("4. Advent am 24.12.: Weihnachten mit vier Kerzen (2028, 2034, 2045)", () => {
  for (const y of [2028, 2034, 2045]) {
    assert.deepEqual({ ...am(`${y}-12-24`) }, { season: "weihnachten", lit: 4 });
    assert.deepEqual({ ...am(`${y}-12-23`) }, { season: "advent", lit: 3 });
    assert.deepEqual({ ...am(`${y}-12-25`) }, { season: "weihnachten" });
  }
  for (let y = 2026; y <= 2046; y++)
    if (![2028, 2034, 2045].includes(y)) assert.equal(am(`${y}-12-24`).lit, undefined, `${y}`);
});

test("Jede Phase außer Advent (1–4 Kerzen) und Winter hat ein Bild, hell und dunkel", () => {
  const gesehen = new Set();
  for (let y = 2026; y <= 2046; y++)
    for (let d = new Date(y, 0, 1, 12); d.getFullYear() === y; d.setDate(d.getDate() + 1)) {
      const s = seasonOf(d),
        eigen = (s.season === "advent" && s.lit > 0) || s.season === "winter";
      for (const dark of [false, true]) {
        const b = saisonBild(s, dark);
        if (eigen) {
          assert.equal(b, null, `${iso(d)} zeichnet app.js selbst`);
          continue;
        }
        assert.ok(b && b.svg.length > 500, `${iso(d)} ${s.season} ${s.station || ""}`);
        assert.match(b.theme.bg, /^#[0-9a-f]{6}$/);
        gesehen.add(`${s.station || s.season}:${dark}`);
      }
    }
  assert.equal(gesehen.size, 2 * 16, [...gesehen].join(" "));
});

test("Bilder sind bei jedem Aufruf gleich und Heiligabend am 4. Advent rückt den Stern", () => {
  const a = saisonBild({ season: "fruehling" }, false).svg.replace(/ctgh-sg\d+/g, ""),
    b = saisonBild({ season: "fruehling" }, false).svg.replace(/ctgh-sg\d+/g, "");
  assert.equal(a, b);
  const w = saisonBild({ season: "weihnachten" }, true).svg,
    w4 = saisonBild({ season: "weihnachten", lit: 4 }, true).svg;
  assert.match(w, /M960 14L963 27/);
  assert.match(w4, /M860 14L863 27/);
});
