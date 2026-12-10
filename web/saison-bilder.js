// CT Gruppenhierarchie – Bilder des Saison-Designs (Kirchenjahr)
//
// Zeichnet für jede Phase des Kirchenjahres ein Kopfzeilen-Bild (SVG, 1280 x 140) in einer
// hellen und einer dunklen Fassung, dazu passende Farben der Oberfläche. Eigene Zeichnungen,
// keine fremden Dateien. Zufallswerte (Sterne, Blumen, Blätter) kommen aus einem festen
// Startwert, damit jedes Bild immer gleich aussieht. Welche Phase gilt, berechnet app.js.

const saisonBild = (() => {
  let seed = 1,
    gid = 0;
  const reseed = (s) => {
    seed = s;
  };
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = (a, b) => a + rnd() * (b - a);
  const id = () => "ctgh-sg" + ++gid;

  const stars = (n, y1 = 80, col = "#fff", x0 = 0, x1 = 1280) =>
    Array.from(
      { length: n },
      () =>
        `<circle cx="${r(x0, x1).toFixed(0)}" cy="${r(4, y1).toFixed(0)}" r="${r(0.5, 1.4).toFixed(1)}" fill="${col}" opacity="${r(0.4, 1).toFixed(2)}"/>`,
    ).join("");

  function glow(cx, cy, rad, col, op = 1) {
    const g = id();
    return `<defs><radialGradient id="${g}"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${rad}" fill="url(#${g})"/>`;
  }
  const lingrad = (stops, x2 = 0, y2 = 1) => {
    const g = id();
    return [
      g,
      `<defs><linearGradient id="${g}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient></defs>`,
    ];
  };
  const hill = (d, fill, extra = "") => `<path d="${d}V140H0Z" fill="${fill}" ${extra}/>`;

  // Partikel
  const snow = (n, col = "#fff") =>
    Array.from(
      { length: n },
      () =>
        `<circle cx="${r(0, 1280)}" cy="${r(0, 140)}" r="${r(1, 2.6)}" fill="${col}" opacity="${r(0.5, 0.95)}"/>`,
    ).join("");
  const petals = (n, cols = ["#ffd1dc", "#fff0f4", "#ffc0cf"]) =>
    Array.from(
      { length: n },
      () =>
        `<ellipse cx="0" cy="0" rx="${r(2.5, 4)}" ry="${r(1.3, 2)}" fill="${cols[Math.floor(r(0, cols.length))]}" transform="translate(${r(0, 1280)} ${r(0, 130)}) rotate(${r(0, 180)})" opacity=".9"/>`,
    ).join("");
  const leaf = (x, y, s, col, rot) =>
    `<path d="M0 0C4-6 12-6 16 0C12 6 4 6 0 0Z M0 0L18 0" fill="${col}" stroke="${col}" stroke-width=".8" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"/>`;
  const leaves = (n, cols = ["#d9822b", "#b8461f", "#e8b33c", "#8c5a22"], y1 = 130) =>
    Array.from({ length: n }, () =>
      leaf(r(0, 1280), r(4, y1), r(0.5, 0.8), cols[Math.floor(r(0, cols.length))], r(0, 360)),
    ).join("");
  const sparks = (
    n,
    cols = ["#ffcf5a", "#ff8a3d", "#fff2b0"],
    x0 = 0,
    x1 = 1280,
    y0 = 4,
    y1 = 130,
  ) =>
    Array.from(
      { length: n },
      () =>
        `<circle cx="${r(x0, x1)}" cy="${r(y0, y1)}" r="${r(0.8, 2)}" fill="${cols[Math.floor(r(0, cols.length))]}" opacity="${r(0.5, 1)}"/>`,
    ).join("");

  // Formen
  const fir = (x, y, s, col = "#2f6b4f", snowcap = false) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0L-13 34H13Z" fill="${col}"/>${snowcap ? '<path d="M0 0L-7 12H7Z" fill="#fff" opacity=".9"/>' : ""}</g>`;
  const bareTree = (x, y, s, col = "#2b2533") =>
    `<g transform="translate(${x} ${y}) scale(${s})" stroke="${col}" fill="none" stroke-linecap="round"><path d="M0 0V-30" stroke-width="3.5"/><path d="M0-14L-12-26M0-20L10-34M0-26L-4-40M-12-26L-18-30M-12-26L-12-36M10-34L16-38M10-34L8-44M0-30L4-42" stroke-width="1.6"/></g>`;
  const cloud = (x, y, s, col = "#fff", op = 1) =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}" opacity="${op}"><circle cx="0" cy="0" r="12"/><circle cx="14" cy="-6" r="15"/><circle cx="30" cy="0" r="11"/><rect x="0" y="0" width="30" height="11"/><circle cx="-6" cy="6" r="6"/><circle cx="36" cy="6" r="6"/></g>`;
  const cross = (x, y, h, col, w = 4) =>
    `<g fill="${col}"><rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}"/><rect x="${x - h * 0.28}" y="${y - h * 0.75}" width="${h * 0.56}" height="${w * 0.85}"/></g>`;
  const sun = (x, y, rad, col = "#ffd45a", rays = true) =>
    glow(x, y, rad * 3.2, col, 0.55) +
    (rays
      ? Array.from(
          { length: 12 },
          (_, i) =>
            `<line x1="${x}" y1="${y - rad - 4}" x2="${x}" y2="${y - rad - 12}" stroke="${col}" stroke-width="2" stroke-linecap="round" transform="rotate(${i * 30} ${x} ${y})"/>`,
        ).join("")
      : "") +
    `<circle cx="${x}" cy="${y}" r="${rad}" fill="${col}"/>`;
  const flame = (x, y, s, outer = "#ff8a2a", inner = "#ffe27a", rot = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 0C-9-6-8-18 0-30C1-22 9-18 6-8C5-3 3-1 0 0Z" fill="${outer}"/><path d="M0 0C-4-3-4-10 0-16C2-10 4-6 2-2Z" fill="${inner}"/></g>`;
  const dove = (x, y, s, col = "#fff", rot = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" fill="${col}"><path d="M-22 2C-10-2 4 0 14-2C18-3 22-6 24-4C26-2 22 0 20 1C14 6 0 8-10 6L-22 12L-18 4Z"/><path d="M-4 0C-8-14-2-26 10-34C8-22 8-10 6 0Z"/><path d="M0 2C-12-6-22-16-24-30C-12-22-4-12 4 0Z" opacity=".85"/><circle cx="20" cy="-3" r=".9" fill="#334"/><path d="M24-4l4 1l-4 1z" fill="#e9b04a"/></g>`;
  const bird = (x, y, s, col = "#33415c") =>
    `<path d="M${x - 8 * s} ${y}q${4 * s} ${-5 * s} ${8 * s} 0q${4 * s} ${-5 * s} ${8 * s} 0" stroke="${col}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  const camelRider = (x, y, s, col = "#1d1830", crown = "#e8c25a") =>
    `<g transform="translate(${x} ${y}) scale(${s})"><g fill="${col}" stroke="${col}"><path d="M-14 0V-18M-8 0V-18M10 0V-18M15 0V-18" stroke-width="2.4"/><path d="M-18-16Q-20-28-8-30Q0-40 8-30Q14-30 18-22L24-34Q26-40 32-40L34-36L28-32L22-16Z" stroke="none"/><path d="M-4-30L-6-44Q0-50 6-44L4-30Z" stroke="none"/><circle cx="0" cy="-49" r="4" stroke="none"/></g><path d="M-4-53l1-4 2 3 1-4 1 4 2-3 1 4z" fill="${crown}"/></g>`;
  const stable = (x, y, s, col = "#1d1830", light = "#ffcf73") =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-34 0V-26L0-44L34-26V0Z" fill="${col}"/><path d="M-38-24L0-48L38-24" stroke="${col}" stroke-width="4" fill="none"/><rect x="-16" y="-24" width="32" height="24" fill="${light}" opacity=".9"/>${glow(0, -10, 30, light, 0.6)}<path d="M-8 0L-5-8H5L8 0Z" fill="#6b4523"/><ellipse cx="0" cy="-9" rx="5" ry="3" fill="#fff6dc"/></g>`;
  const wheat = (x, y, h, col = "#e2b552", rot = 0) => {
    let g = `<g transform="translate(${x} ${y}) rotate(${rot})" stroke="${col}" fill="${col}"><path d="M0 0Q2 ${-h / 2} 0 ${-h}" fill="none" stroke-width="1.2"/>`;
    for (let i = 0; i < 5; i++) {
      const yy = -h + 2 + i * 4;
      g += `<ellipse cx="-2.2" cy="${yy}" rx="1.6" ry="3" transform="rotate(-25 -2.2 ${yy})" stroke="none"/><ellipse cx="2.2" cy="${yy + 2}" rx="1.6" ry="3" transform="rotate(25 2.2 ${yy + 2})" stroke="none"/>`;
    }
    return g + `<path d="M0 ${-h}l0 -8" stroke-width=".6"/></g>`;
  };
  const grapes = (x, y, s, col = "#5b2a6e", hi = "#8a4ea0") => {
    let g = `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-4Q2-10 6-12" stroke="#6b4a22" stroke-width="1.6" fill="none"/>`;
    const rows = [4, 3, 3, 2, 1];
    rows.forEach((n, ri) => {
      for (let i = 0; i < n; i++) {
        const cx = (i - (n - 1) / 2) * 5.2,
          cy = ri * 4.6;
        g += `<circle cx="${cx}" cy="${cy}" r="3" fill="${col}"/><circle cx="${cx - 1}" cy="${cy - 1}" r="1" fill="${hi}"/>`;
      }
    });
    return g + "</g>";
  };
  const vineLeaf = (x, y, s, col = "#5f8a2e", rot = 0) =>
    `<path d="M0 0C-6-2-12-8-10-14C-14-16-12-22-6-20C-6-26 0-28 2-22C6-28 14-24 10-18C16-16 16-8 8-8C8-2 4 0 0 0Z" fill="${col}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"/>`;
  const lutherrose = (x, y, s) => {
    const petals = Array.from(
      { length: 5 },
      (_, i) => `<circle cx="0" cy="-14" r="9" transform="rotate(${i * 72})" fill="#fff"/>`,
    ).join("");
    return `<g transform="translate(${x} ${y}) scale(${s})"><circle r="30" fill="#e2b14a"/><circle r="27" fill="#2f5fb8"/>${petals}<circle r="13" fill="#fff"/><path d="M0 11C-12 2-12-10-5-10C-2-10 0-8 0-6C0-8 2-10 5-10C12-10 12 2 0 11Z" fill="#c0392b"/><path d="M-1.4-9h2.8v4h4v2.8h-4v8h-2.8v-8h-4v-2.8h4z" fill="#111"/></g>`;
  };
  const chalice = (x, y, s, col = "#e2b14a") =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><path d="M-12-34H12C12-20 6-14 2-12V-4H8V0H-8V-4H-2V-12C-6-14-12-20-12-34Z"/><ellipse cx="0" cy="-34" rx="12" ry="2.4" fill="#8e2333"/></g>`;
  const bread = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 0C-24-14-12-20 0-20S24-14 22 0Z" fill="#c98a45"/><path d="M-12-14l4 6M-3-17l4 7M6-16l4 7" stroke="#8a5523" stroke-width="2" stroke-linecap="round"/></g>`;
  const palm = (x, y, s, col = "#4f8a3a", rot = 0) => {
    let g = `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" stroke="${col}" fill="none" stroke-linecap="round"><path d="M0 0Q20-20 60-28" stroke-width="2"/>`;
    for (let i = 1; i < 14; i++) {
      const t = i / 14,
        px = 60 * t * (2 - t) * 0.9 + 6 * t,
        py = -28 * t - 8 * Math.sin(Math.PI * t) * 0;
      const bx = px,
        by = -20 * t * (2 - t) * 0.7 - 8 * t;
      g += `<path d="M${bx} ${by}l${-4 - 6 * (1 - t)} ${-12 + 4 * t}M${bx} ${by}l${6 * (1 - t) + 2} ${10 - 4 * t}" stroke-width="1.6"/>`;
    }
    return g + "</g>";
  };
  const thorns = (x, y, s, col = "#4a3a3a") => {
    let g = `<g transform="translate(${x} ${y}) scale(${s})" stroke="${col}" fill="none" stroke-linecap="round"><ellipse rx="26" ry="9" stroke-width="3"/><ellipse rx="24" ry="7" stroke-width="2" transform="rotate(6)"/><ellipse rx="25" ry="8" stroke-width="2" transform="rotate(-5)"/>`;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2,
        cx = 25 * Math.cos(a),
        cy = 8.5 * Math.sin(a);
      g += `<path d="M${cx} ${cy}l${3 * Math.cos(a + 0.9) + (i % 2 ? 2 : -2)} ${-5 + (i % 3)}" stroke-width="1.3"/>`;
    }
    return g + "</g>";
  };
  const tomb = (x, y, s, rock = "#5a5260", open = true, inner = "#151018", stone = "#7a7280") =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-60 0C-58-30-30-52 0-52S58-30 60 0Z" fill="${rock}"/><path d="M-14 0V-20A14 14 0 0 1 14-20V0Z" fill="${open ? inner : inner}"/>${open ? `<circle cx="34" cy="-15" r="15" fill="${stone}"/><circle cx="34" cy="-15" r="10" fill="none" stroke="#0002" stroke-width="2"/>` : `<circle cx="0" cy="-17" r="17" fill="${stone}"/><circle cx="0" cy="-17" r="11" fill="none" stroke="#0003" stroke-width="2"/>`}</g>`;
  const city = (x, y, s, col) =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><path d="M0 0V-22H14V-30H22V-22H40V-26A10 10 0 0 1 60-26V-22H80V-34H90V-22H110V-28H118V-22H140V0Z"/><path d="M64 0V-14A6 6 0 0 1 76-14V0Z" fill="#0004"/><circle cx="50" cy="-30" r="9"/><rect x="49" y="-44" width="2" height="7"/></g>`;
  const church = (x, y, s, col) =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><rect x="-6" y="-40" width="12" height="40"/><path d="M-7-40L0-58L7-40Z"/><rect x="-0.8" y="-66" width="1.6" height="9"/><rect x="-3.5" y="-63" width="7" height="1.4"/><path d="M6-22H40V0H6Z"/><path d="M4-22L22-32L42-22Z"/></g>`;
  const apple = (x, y, s, col = "#c0392b") =>
    `<g transform="translate(${x} ${y}) scale(${s})"><circle r="6" fill="${col}"/><path d="M0-6q1-3 3-4" stroke="#5b3a1a" stroke-width="1.2"/></g>`;
  const flower = (x, y, s, col = "#f5d04a", center = "#c27a1a") =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0V14" stroke="#4f8a3a" stroke-width="1.2"/>${Array.from({ length: 6 }, (_, i) => `<ellipse cx="0" cy="-4" rx="2" ry="4" fill="${col}" transform="rotate(${i * 60})"/>`).join("")}<circle r="2" fill="${center}"/></g>`;

  // ---- Farben der Oberfläche je Bild ----
  const DARK = {
    bg: "#0f1830",
    surface: "#16223f",
    line: "#2a3a62",
    ink: "#eef2fb",
    mut: "#a7b3cf",
    acc: "#e2b14a",
    accInk: "#1a1406",
    btnBg: "#1d2b50",
    btnLine: "#34467a",
    btnInk: "#e9eefb",
    title: "#fff",
    green: "#8fe0a5",
  };
  const LIGHT = {
    bg: "#f3f5f9",
    surface: "#ffffff",
    line: "#d8dee9",
    ink: "#1f2937",
    mut: "#5b6475",
    acc: "#2f6fb3",
    accInk: "#fff",
    btnBg: "#ffffff",
    btnLine: "#cfd6e2",
    btnInk: "#1f2937",
    title: "#1f2937",
    green: "#1f7a3e",
  };
  const T = (base, o) => ({ ...base, ...o });
  const sky = (stops) => {
    const [g, d] = lingrad(stops);
    return d + `<rect width="1280" height="140" fill="url(#${g})"/>`;
  };
  const rows = (yb, amp, n, col) =>
    Array.from(
      { length: n },
      (_, i) =>
        `<path d="M0 ${yb + i * 6}C300 ${yb - amp + i * 6} 700 ${yb + amp + i * 6} 1280 ${yb - amp / 2 + i * 6}" stroke="${col}" stroke-width="2.6" stroke-dasharray="3 5" fill="none" stroke-linecap="round"/>`,
    ).join("");
  const waves = (col, op) =>
    `<g class="waves">` +
    Array.from({ length: 7 }, (_, i) => {
      const y = 84 + i * 6;
      return `<path d="M0 ${y}${Array.from({ length: 33 }, () => "q20 -4 40 0").join("")}" transform="translate(${(i % 2) * 20} 0)" stroke="${col}" stroke-width="${1 + i * 0.15}" fill="none" opacity="${op + i * 0.07}"/>`;
    }).join("") +
    "</g>";
  const vine = (stem, leafc, g1, g2) =>
    `<path d="M560 6C640 22 700 2 790 16S940 4 1030 18" stroke="${stem}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    [
      [600, 18, 1, 20],
      [680, 12, 1.2, -15],
      [770, 16, 1, 30],
      [860, 10, 1.3, -10],
      [950, 14, 1, 15],
      [1010, 18, 0.9, -25],
    ]
      .map(([x, y, s, r]) => vineLeaf(x, y + 22, s * 1.4, leafc, r))
      .join("") +
    grapes(640, 32, 1.3, g1[0], g1[1]) +
    grapes(820, 28, 1.5, "#3a2050", "#6a4a80") +
    grapes(990, 32, 1.2, g2[0], g2[1]);
  const win = (x, y, w, h, halo) =>
    `<path d="M${x} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V${y + h}Z" fill="${halo ? "#ffcf73" : "#ffd27a"}"/>` +
    (halo ? glow(x + w / 2, y + h / 2, 22, "#ffcf73", 0.55) : "");
  const firs = (col) =>
    [
      [600, 1.5],
      [640, 1.15],
      [575, 0.9],
      [940, 1.4],
      [980, 1.0],
      [1010, 1.25],
    ]
      .map(([x, k]) => fir(x, 112 - 34 * k, k, col))
      .join("");

  // ---- Bilder: je Phase hell und dunkel (Auswahl des Inhabers vom 10.12.2026) ----
  const B = {
    advent0: [
      () => {
        reseed(12);
        return {
          theme: T(LIGHT, { bg: "#f6f3f8", surface: "#fff", line: "#e2dcea", acc: "#7a5a9a" }),
          svg:
            sky(["#e6def0", "#f4e6ea", "#fbefe6"]) +
            hill("M0 112C250 96 520 118 800 106S1150 100 1280 110", "#d8cfe2") +
            bareTree(620, 108, 1.4, "#8a7a98") +
            bareTree(700, 104, 1.1, "#8a7a98") +
            bareTree(930, 106, 1.25, "#8a7a98"),
        };
      },
      () => {
        reseed(12);
        return {
          theme: T(DARK, {
            bg: "#161428",
            surface: "#201d38",
            line: "#352f58",
            btnBg: "#2a2548",
            btnLine: "#41396b",
            acc: "#d9b56a",
          }),
          svg:
            sky(["#1c1838", "#3b2f5c", "#7a5a72"]) +
            stars(25, 60) +
            hill("M0 112C250 96 520 118 800 106S1150 100 1280 110", "#241f3d") +
            bareTree(620, 108, 1.4, "#18142a") +
            bareTree(700, 104, 1.1, "#18142a") +
            bareTree(930, 106, 1.25, "#18142a"),
        };
      },
    ],
    weihnachten: [
      () => {
        reseed(23);
        return {
          theme: T(LIGHT, { bg: "#fbf7ef", surface: "#fffdf8", line: "#ecdfc6", acc: "#b8862a" }),
          svg:
            sky(["#f2dcc0", "#f8ead6", "#fbf3e6"]) +
            glow(960, 30, 40, "#fff6c0", 0.9) +
            `<path d="M960 14L963 27L976 30L963 33L960 46L957 33L944 30L957 27Z" fill="#e8b84a"/>` +
            hill("M0 112C200 100 420 110 640 104S1000 96 1280 108", "#e2c9a0") +
            camelRider(600, 118, 0.85, "#6a4a32", "#e8b84a") +
            camelRider(680, 118, 0.85, "#6a4a32", "#e8b84a") +
            camelRider(760, 118, 0.85, "#6a4a32", "#e8b84a") +
            stable(990, 112, 0.7, "#8a6a4a"),
        };
      },
      () => {
        reseed(23);
        return {
          theme: T(DARK, {
            bg: "#16132a",
            surface: "#201c3a",
            line: "#363060",
            btnBg: "#2a2550",
            btnLine: "#433b72",
            acc: "#e8c25a",
          }),
          svg:
            sky(["#0f0c26", "#2a2050", "#5a3c5e"]) +
            stars(70, 90) +
            glow(960, 30, 40, "#fff3c4", 0.8) +
            `<path d="M960 14L963 27L976 30L963 33L960 46L957 33L944 30L957 27Z" fill="#fff6d0"/>` +
            hill("M0 112C200 100 420 110 640 104S1000 96 1280 108", "#3a2c4a") +
            camelRider(600, 118, 0.85) +
            camelRider(680, 118, 0.85) +
            camelRider(760, 118, 0.85) +
            stable(990, 112, 0.7, "#1a1430"),
        };
      },
    ],
    pfingsten: [
      () => {
        reseed(42);
        return {
          theme: T(LIGHT, { acc: "#c99a2e", bg: "#f4f8fc" }),
          svg:
            sky(["#a8cdf0", "#dcecfa", "#f8f4e4"]) +
            `<path d="M740 0L620 140H900Z" fill="#ffe8a0" opacity=".3"/><path d="M760 0L700 140H820Z" fill="#ffe8a0" opacity=".3"/>` +
            glow(760, 40, 120, "#fff2b0", 0.8) +
            dove(760, 58, 1.3, "#fff", 10).replace(
              'fill="#fff"',
              'fill="#fff" stroke="#c8d4e4" stroke-width=".8"',
            ) +
            sparks(30, ["#f2cf6b", "#ffe8a0"], 640, 900) +
            hill("M0 120C300 110 900 126 1280 116", "#b8d4ec"),
        };
      },
      () => {
        reseed(42);
        return {
          theme: T(DARK, { bg: "#101a30", surface: "#182440", acc: "#f2cf6b" }),
          svg:
            sky(["#14244a", "#2f5090", "#5a7ab8"]) +
            `<path d="M740 0L620 140H900Z" fill="#fff6d0" opacity=".18"/><path d="M760 0L700 140H820Z" fill="#fff6d0" opacity=".18"/>` +
            glow(760, 40, 120, "#fff6d0", 0.6) +
            dove(760, 58, 1.3, "#fff", 10) +
            sparks(30, ["#fff6d0", "#ffffff"], 640, 900) +
            hill("M0 120C300 110 900 126 1280 116", "#1c2c58"),
        };
      },
    ],
    fruehling: [
      () => {
        reseed(51);
        return {
          theme: T(LIGHT, { acc: "#3f8a4a" }),
          svg:
            sky(["#bfe0f7", "#e9f5fc"]) +
            cloud(620, 30, 1, "#fff") +
            cloud(900, 22, 0.8, "#fff") +
            hill("M0 104C240 88 520 106 800 98S1150 92 1280 100", "#9ccf74") +
            hill("M0 122C300 112 800 128 1280 116", "#7dbb5a") +
            Array.from({ length: 70 }, (_, i) =>
              flower(
                rnd() * 1280,
                108 + rnd() * 26,
                0.7 + rnd() * 0.5,
                ["#f5d04a", "#ffffff", "#f29ab8", "#b89af0"][i % 4],
              ),
            ).join("") +
            petals(40),
        };
      },
      () => {
        reseed(51);
        return {
          theme: T(DARK, {
            bg: "#121a24",
            surface: "#1a2430",
            line: "#2e3e4e",
            btnBg: "#22303e",
            btnLine: "#3a4e60",
            acc: "#9ad07a",
            accInk: "#0e1a0a",
            green: "#9ad07a",
          }),
          svg:
            sky(["#141c3a", "#2a3a5e", "#4a5a78"]) +
            stars(40, 70) +
            `<circle cx="980" cy="30" r="12" fill="#f2ecd2"/>` +
            hill("M0 104C240 88 520 106 800 98S1150 92 1280 100", "#2a4a34") +
            hill("M0 122C300 112 800 128 1280 116", "#22402c") +
            Array.from({ length: 70 }, (_, i) =>
              flower(
                rnd() * 1280,
                108 + rnd() * 26,
                0.7 + rnd() * 0.5,
                ["#e8d46a", "#e8e8f0", "#d88aa8", "#a88ad8"][i % 4],
              ),
            ).join("") +
            petals(30, ["#d8b0c0", "#e8d8e0"]),
        };
      },
    ],
    sommer: [
      () => {
        reseed(62);
        return {
          theme: T(LIGHT, { acc: "#2f7ab3" }),
          svg:
            sky(["#7cbcec", "#d6ecfb"]) +
            sun(700, 30, 13, "#ffd45a") +
            cloud(560, 26, 0.8, "#fff") +
            cloud(980, 34, 0.7, "#fff") +
            `<rect y="78" width="1280" height="62" fill="#3a8cc8"/><rect y="78" width="1280" height="3" fill="#2a74ac"/>` +
            waves("#fff", 0.25) +
            `<path d="M0 124C200 118 420 128 640 122S1000 116 1280 124V140H0Z" fill="#f4f8fb" opacity=".85"/><path d="M0 128C220 124 440 132 660 127S1020 122 1280 129V140H0Z" fill="#ecd9a8"/>` +
            `<g transform="translate(900 78)"><path d="M-12 0h26l-4 4h-18z" fill="#f2f2f2"/><path d="M0 0V-20l11 18z" fill="#fff"/><path d="M-1 0V-14l-8 12z" fill="#fff" opacity=".9"/></g>` +
            bird(620, 50, 1.1, "#4a5a6a") +
            bird(650, 42, 0.9, "#4a5a6a") +
            bird(1020, 56, 1, "#4a5a6a"),
        };
      },
      () => {
        reseed(62);
        return {
          theme: T(DARK, {
            bg: "#0e1826",
            surface: "#152234",
            line: "#27405a",
            btnBg: "#1c2e44",
            btnLine: "#33506e",
            acc: "#7ac0e8",
            accInk: "#06121c",
          }),
          svg:
            sky(["#0a1430", "#1e3058"]) +
            stars(50, 70) +
            glow(860, 34, 40, "#f2ecd2", 0.5) +
            `<circle cx="860" cy="34" r="12" fill="#f2ecd2"/><rect y="78" width="1280" height="62" fill="#143456"/><rect y="78" width="1280" height="2" fill="#0e2844"/>` +
            waves("#a8c8e8", 0.15) +
            Array.from(
              { length: 10 },
              (_, i) =>
                `<path d="M${850 - i * 3} ${84 + i * 4}h${20 + i * 6}" stroke="#f2ecd2" stroke-width="1.6" opacity="${0.7 - i * 0.05}"/>`,
            ).join("") +
            `<path d="M0 124C200 118 420 128 640 122S1000 116 1280 124V140H0Z" fill="#c8d8e8" opacity=".35"/><path d="M0 128C220 124 440 132 660 127S1020 122 1280 129V140H0Z" fill="#4a4a50"/>`,
        };
      },
    ],
    spaetsommer: [
      () => {
        reseed(73);
        return {
          theme: T(LIGHT, {
            bg: "#fbf6ea",
            surface: "#fffdf6",
            line: "#ead9b8",
            acc: "#8a4a8a",
            accInk: "#fff",
          }),
          svg:
            sky(["#9cc6ea", "#f2e4c0"]) +
            sun(1080, 60, 11, "#ffd45a", false) +
            hill("M0 86C260 74 520 90 800 80S1150 78 1280 86", "#b8a85a") +
            rows(90, 8, 8, "#6a7a2a") +
            church(700, 104, 1, "#c8b088") +
            `<path d="M746 104V90L760 82L774 90V104ZM780 104V94L792 88L804 94V104Z" fill="#b89a78"/>` +
            hill("M0 126C300 116 800 132 1280 120", "#9a8a3a") +
            Array.from({ length: 5 }, (_, i) =>
              bird(880 + i * 28, 62 + (i % 2) * 8, 0.8, "#3a3a4a"),
            ).join("") +
            vine("#6b4a22", "#5f8a2e", ["#5b2a6e", "#8a4ea0"], ["#8aa83a", "#c4d86a"]),
        };
      },
      () => {
        reseed(73);
        return {
          theme: T(DARK, {
            bg: "#1a1614",
            surface: "#24201c",
            line: "#423a30",
            btnBg: "#2e2822",
            btnLine: "#4e4436",
            acc: "#c88ad0",
            accInk: "#1a0e1c",
            green: "#b8d88a",
          }),
          svg:
            sky(["#1e1a3a", "#5a3a5a", "#d8884a"]) +
            stars(15, 40) +
            hill("M0 86C260 74 520 90 800 80S1150 78 1280 86", "#3a3424") +
            rows(90, 8, 8, "#22301a") +
            church(700, 104, 1, "#2a2420") +
            `<rect x="703" y="78" width="6" height="8" fill="#ffcf73"/>` +
            `<path d="M746 104V90L760 82L774 90V104ZM780 104V94L792 88L804 94V104Z" fill="#2a2420"/><rect x="756" y="92" width="6" height="6" fill="#ffcf73"/><rect x="789" y="96" width="6" height="5" fill="#ffcf73"/>` +
            glow(775, 95, 40, "#ffcf73", 0.3) +
            hill("M0 126C300 116 800 132 1280 120", "#2a2418") +
            vine("#4a3418", "#3e5a22", ["#4a2a5e", "#6a4a80"], ["#6a8a2a", "#9ab04a"]),
        };
      },
    ],
    erntedank: [
      () => {
        reseed(83);
        return {
          theme: T(LIGHT, {
            bg: "#faf4ea",
            surface: "#fffaf2",
            line: "#ead8bc",
            acc: "#b8641e",
            accInk: "#fff",
          }),
          svg:
            sky(["#f2dcb8", "#fbeedc"]) +
            leaves(30, ["#d9822b", "#b8461f", "#e8b33c"], 100) +
            `<rect y="120" width="1280" height="20" fill="#c89a6a"/><path d="M0 120H1280" stroke="#a87a4a" stroke-width="2"/>` +
            `<g transform="translate(780 122)"><path d="M-60-28H60L48 0H-48Z" fill="#a8743a"/><path d="M-58-22H58M-54-14H54M-50-6H50" stroke="#7a4a1e" stroke-width="2"/><path d="M-50-28Q0-80 50-28" stroke="#7a4a1e" stroke-width="4" fill="none"/></g>` +
            grapes(740, 84, 1.4) +
            grapes(800, 80, 1.3, "#8aa83a", "#c4d86a") +
            apple(770, 90, 1.3) +
            apple(830, 92, 1.2, "#d9a02a") +
            bread(860, 122, 0.9) +
            Array.from({ length: 6 }, (_, i) =>
              wheat(700 + i * 5, 96, 30, "#d4a03a", -30 + i * 6),
            ).join("") +
            vineLeaf(724, 100, 1.4, "#c8641e", -30) +
            vineLeaf(850, 96, 1.2, "#b8461f", 20),
        };
      },
      () => {
        reseed(83);
        return {
          theme: T(DARK, {
            bg: "#1a1410",
            surface: "#241c16",
            line: "#44362a",
            btnBg: "#2e241c",
            btnLine: "#4e3e2e",
            acc: "#e8a43a",
            accInk: "#1e1206",
          }),
          svg:
            sky(["#1e1612", "#3a2a1e"]) +
            leaves(26, ["#b8641e", "#8a3a1a", "#c89a2a"], 100) +
            glow(780, 96, 140, "#ffbf5a", 0.35) +
            `<rect y="120" width="1280" height="20" fill="#4a3220"/><path d="M0 120H1280" stroke="#2e1e12" stroke-width="2"/>` +
            `<g transform="translate(780 122)"><path d="M-60-28H60L48 0H-48Z" fill="#8a5a2a"/><path d="M-58-22H58M-54-14H54M-50-6H50" stroke="#5a3414" stroke-width="2"/><path d="M-50-28Q0-80 50-28" stroke="#5a3414" stroke-width="4" fill="none"/></g>` +
            grapes(740, 84, 1.4) +
            grapes(800, 80, 1.3, "#8aa83a", "#c4d86a") +
            apple(770, 90, 1.3) +
            apple(830, 92, 1.2, "#d9a02a") +
            bread(860, 122, 0.9) +
            Array.from({ length: 6 }, (_, i) =>
              wheat(700 + i * 5, 96, 30, "#d4a03a", -30 + i * 6),
            ).join("") +
            vineLeaf(724, 100, 1.4, "#c8641e", -30) +
            vineLeaf(850, 96, 1.2, "#b8461f", 20) +
            `<g transform="translate(940 120)"><rect x="-5" y="-22" width="10" height="22" fill="#f2ead2"/><path d="M0-34c-4 5-4 9 0 11c4-2 4-6 0-11z" fill="#ffd27a"/></g>` +
            glow(940, 96, 30, "#ffcf73", 0.6),
        };
      },
    ],
    reformation: [
      () => {
        reseed(91);
        return {
          theme: T(LIGHT, { acc: "#2f5fb8", bg: "#f5f7fb" }),
          svg:
            sky(["#b8d0ee", "#e8f0fa"]) +
            glow(760, 66, 80, "#ffe8a0", 0.6) +
            lutherrose(760, 66, 1.4) +
            leaves(26, ["#d9822b", "#b8461f", "#e8b33c"]) +
            hill("M0 126C300 118 900 132 1280 122", "#c8a86a"),
        };
      },
      () => {
        reseed(91);
        return {
          theme: T(DARK, {
            bg: "#121a2c",
            surface: "#1a2440",
            line: "#2e3e66",
            btnBg: "#223056",
            btnLine: "#3a4c80",
            acc: "#e2b14a",
          }),
          svg:
            sky(["#14204a", "#24346a"]) +
            glow(760, 66, 80, "#e2b14a", 0.35) +
            lutherrose(760, 66, 1.4) +
            leaves(26, ["#d9822b", "#b8461f", "#e8b33c"]) +
            hill("M0 126C300 118 900 132 1280 122", "#1a2650"),
        };
      },
    ],
    spaetherbst: [
      () => {
        reseed(103);
        const k = `<g transform="translate(700 116)"><rect x="0" y="-76" width="26" height="76" fill="#e8e0d4"/><path d="M-2-76L13-104L28-76Z" fill="#8a4a3a"/><rect x="12" y="-116" width="2" height="12" fill="#5a4a40"/><rect x="8" y="-112" width="10" height="2" fill="#5a4a40"/><rect x="26" y="-44" width="110" height="44" fill="#e8e0d4"/><path d="M22-44L81-66L140-44Z" fill="#8a4a3a"/>${win(7, -66, 12, 20)}${[40, 66, 92, 118].map((x) => win(x, -36, 12, 22)).join("")}<path d="M6 0V-14A7 7 0 0 1 20-14V0Z" fill="#6a4a3a"/></g>`;
        return {
          theme: T(LIGHT, { bg: "#f5f4f2", surface: "#fff", line: "#e0dcd6", acc: "#a8642a" }),
          svg:
            sky(["#c8ccd4", "#e8e6e2"]) +
            hill("M0 108C300 98 800 116 1280 104", "#a8b09a") +
            k +
            firs("#2f5a3c") +
            leaves(14, ["#b8461f", "#8c5a22", "#d9822b"]),
        };
      },
      () => {
        reseed(103);
        const k = `<g transform="translate(700 116)"><rect x="0" y="-76" width="26" height="76" fill="#3a2e2a"/><path d="M-2-76L13-104L28-76Z" fill="#2a201e"/><rect x="12" y="-116" width="2" height="12" fill="#2a201e"/><rect x="8" y="-112" width="10" height="2" fill="#2a201e"/>
    <rect x="26" y="-44" width="110" height="44" fill="#3a2e2a"/><path d="M22-44L81-66L140-44Z" fill="#2a201e"/>${win(7, -66, 12, 20, true)}${[40, 66, 92, 118].map((x) => win(x, -36, 12, 22, true)).join("")}<path d="M6 0V-14A7 7 0 0 1 20-14V0Z" fill="#ffcf73"/></g>`;
        return {
          theme: T(DARK, {
            bg: "#1a1614",
            surface: "#24201c",
            line: "#3e3630",
            btnBg: "#2c2622",
            btnLine: "#4a403a",
            acc: "#f2b45a",
            accInk: "#1e1206",
          }),
          svg:
            sky(["#2a2436", "#5a4450", "#8a6a5a"]) +
            stars(12, 40) +
            hill("M0 108C300 98 800 116 1280 104", "#2e2626") +
            glow(780, 90, 120, "#ffcf73", 0.25) +
            k +
            firs("#1f3a2c") +
            leaves(14, ["#b8461f", "#8c5a22", "#d9822b"]),
        };
      },
    ],
  };

  // ---- Ostern: eine Landschaft (Jerusalem, Golgota), die sich mit den Stationen wandelt ----
  const base = (skyc, hillc, cityc) =>
    sky(skyc) +
    hill("M0 112C200 100 420 108 640 104S1000 92 1280 106", hillc) +
    city(1080, 104, 0.9, cityc);
  const golgota = (c) => hill("M560 140C600 110 660 86 720 84S840 110 880 140", c);
  const PL = T(LIGHT, { bg: "#f7f4fa", surface: "#fff", line: "#e3dbee", acc: "#6a4a9a" }),
    PD = T(DARK, {
      bg: "#17132a",
      surface: "#211b3a",
      line: "#3a3060",
      btnBg: "#2a2350",
      btnLine: "#483d78",
      acc: "#b49ad8",
      accInk: "#160f26",
    });
  const FL = T(LIGHT, { bg: "#f3f3f5", surface: "#fafafb", line: "#dcdce2", acc: "#4a4a58" }),
    FD = T(DARK, {
      bg: "#0d0d12",
      surface: "#16161e",
      line: "#2a2a36",
      btnBg: "#1e1e28",
      btnLine: "#33333f",
      acc: "#9a9aa8",
      accInk: "#0d0d12",
    });
  const EL = T(LIGHT, { bg: "#fbf8ef", surface: "#fffdf7", line: "#ece2c8", acc: "#c99a2e" }),
    ED = T(DARK, {
      bg: "#1a1a24",
      surface: "#242434",
      line: "#3a3a52",
      btnBg: "#2c2c40",
      btnLine: "#4a4a66",
      acc: "#f2cf6b",
    });
  const HL = T(LIGHT, { bg: "#f3f7fc", line: "#d9e4f2", acc: "#3c78c0" }),
    HD = T(DARK, { bg: "#141c30", surface: "#1c2640", line: "#33426a", acc: "#f2cf6b" });
  const OSTERN = {
    passion: [
      () => ({
        theme: PL,
        svg:
          base(["#e4dcf0", "#efe4ee", "#f6ece6"], "#d6cce4", "#b8aacc") +
          thorns(700, 116, 1.1, "#6a5a6a") +
          bareTree(560, 108, 1, "#8a7a98"),
      }),
      () => ({
        theme: PD,
        svg:
          base(["#1c1636", "#4a3768", "#7a5a7a"], "#2c2444", "#1d1730") +
          stars(15, 50) +
          thorns(700, 116, 1.1, "#1a1424") +
          bareTree(560, 108, 1, "#1a1424"),
      }),
    ],
    palmsonntag: [
      () => ({
        theme: PL,
        svg:
          base(["#e8e0f4", "#f6eee4"], "#d6cce4", "#b8aacc") +
          palm(560, 128, 1.1, "#4f8a3a", -20) +
          palm(860, 132, 1.1, "#4f8a3a", -160) +
          palm(640, 136, 0.8, "#3f7a2a", -10) +
          palm(940, 134, 0.8, "#3f7a2a", -170),
      }),
      () => ({
        theme: PD,
        svg:
          base(["#2a2250", "#6a5a8a", "#c9a37a"], "#3a3058", "#2a2242") +
          palm(560, 128, 1.1, "#5f9a48", -20) +
          palm(860, 132, 1.1, "#5f9a48", -160) +
          palm(640, 136, 0.8, "#4f8a3a", -10) +
          palm(940, 134, 0.8, "#4f8a3a", -170),
      }),
    ],
    gruendonnerstag: [
      () => ({
        theme: PL,
        svg:
          base(["#ece2f0", "#f6ead8"], "#ddd0e0", "#c0b0c8") +
          glow(760, 100, 80, "#ffcf73", 0.5) +
          bread(720, 118, 1) +
          chalice(790, 118, 1, "#c99a2e"),
      }),
      () => ({
        theme: PD,
        svg:
          base(["#140f2a", "#2c2248"], "#241c3c", "#1a1430") +
          stars(30, 70) +
          glow(760, 100, 80, "#ffcf73", 0.45) +
          bread(720, 118, 1) +
          chalice(790, 118, 1),
      }),
    ],
    karfreitag: [
      () => ({
        theme: FL,
        svg:
          sky(["#c8c8d0", "#e4e4ea"]) +
          hill("M0 118C300 110 900 120 1280 114", "#b4b4bc") +
          golgota("#a4a4ae") +
          cross(720, 86, 56, "#3a3a44", 5) +
          cross(660, 100, 36, "#3a3a44", 3.5) +
          cross(780, 100, 36, "#3a3a44", 3.5),
      }),
      () => ({
        theme: FD,
        svg:
          sky(["#050507", "#1a1a22", "#2a2430"]) +
          hill("M0 118C300 110 900 120 1280 114", "#0d0d12") +
          golgota("#121218") +
          cross(720, 86, 56, "#050507", 5) +
          cross(660, 100, 36, "#050507", 3.5) +
          cross(780, 100, 36, "#050507", 3.5),
      }),
    ],
    karsamstag: [
      () => ({
        theme: FL,
        svg:
          sky(["#d4d4da", "#ececf0"]) +
          hill("M0 118C300 110 900 120 1280 114", "#bcbcc4") +
          tomb(760, 124, 1, "#9a9aa4", false, "#3a3a44", "#7a7a86"),
      }),
      () => ({
        theme: FD,
        svg:
          sky(["#08080c", "#1c1c26"]) +
          stars(25, 70, "#b8b8c8") +
          hill("M0 118C300 110 900 120 1280 114", "#121218") +
          tomb(760, 124, 1, "#24242e", false, "#08080c", "#3a3a46"),
      }),
    ],
    auferstehung: [
      () => ({
        theme: EL,
        svg:
          sky(["#bcd6f0", "#ffe6b0", "#fff4d8"]) +
          sun(900, 116, 20, "#ffd86a") +
          hill("M0 112C200 100 420 108 640 104S1000 92 1280 106", "#c8b49a") +
          tomb(740, 124, 1, "#a8968a", true, "#4a3a34", "#c4b6aa") +
          glow(740, 108, 40, "#fff6d0", 0.8) +
          flower(820, 124, 1, "#fff") +
          flower(840, 128, 0.8, "#fff") +
          flower(660, 126, 0.9, "#fff"),
      }),
      () => ({
        theme: ED,
        svg:
          sky(["#1a1c3a", "#5a3a5a", "#d8884a"]) +
          stars(15, 40) +
          sun(900, 124, 20, "#ffd08a") +
          hill("M0 112C200 100 420 108 640 104S1000 92 1280 106", "#3a2e34") +
          tomb(740, 124, 1, "#5a4c4a", true, "#140e10", "#6e605c") +
          glow(740, 108, 46, "#fff0c0", 0.7) +
          flower(820, 124, 1, "#f4ecd8") +
          flower(660, 126, 0.9, "#f4ecd8"),
      }),
    ],
    himmelfahrt: [
      () => ({
        theme: HL,
        svg:
          sky(["#9cc2ec", "#cde2f6", "#eef4fb"]) +
          glow(760, 20, 90, "#fff6d0", 0.9) +
          `<path d="M720 140L740 0H780L800 140Z" fill="#fff" opacity=".15"/>` +
          cloud(600, 40, 1.4, "#fff", 0.9) +
          cloud(860, 50, 1.6, "#fff", 0.9) +
          cloud(700, 70, 1, "#fff", 0.8) +
          hill("M0 118C300 108 900 124 1280 112", "#7a9a6a"),
      }),
      () => ({
        theme: HD,
        svg:
          sky(["#0e1630", "#24345e"]) +
          stars(30, 80) +
          glow(760, 10, 100, "#fff3c4", 0.7) +
          `<path d="M720 140L740 0H780L800 140Z" fill="#fff6d0" opacity=".12"/>` +
          cloud(600, 40, 1.4, "#8a9ac0", 0.6) +
          cloud(860, 50, 1.6, "#8a9ac0", 0.6) +
          cloud(700, 70, 1, "#9aaad0", 0.5) +
          hill("M0 118C300 108 900 124 1280 112", "#1c2a3a"),
      }),
    ],
  };

  // Liefert { svg, theme } für eine Phase aus seasonOf() oder null (Advent und Winter zeichnet
  // app.js selbst). Am 24.12. mit vier Kerzen rückt der Stern nach links, Platz für den Kranz.
  return function saisonBild(s, dark) {
    let f;
    if (s.season === "advent") f = s.lit ? null : B.advent0;
    else if (s.season === "ostern") f = OSTERN[s.station];
    else f = B[s.season];
    if (!f) return null;
    let o;
    if (s.season === "ostern") {
      // Alle Stationen ziehen der Reihe nach aus derselben Zufallsfolge (feste Sternbilder)
      reseed(31);
      for (const k in OSTERN) {
        o = OSTERN[k][dark ? 1 : 0]();
        if (k === s.station) break;
      }
    } else o = f[dark ? 1 : 0]();
    if (s.season === "weihnachten" && s.lit === 4)
      o.svg = o.svg.replace(/(?<![\d.])(960|963|976|957|944)(?!\d)/g, (m) => String(+m - 100));
    return o;
  };
})();
