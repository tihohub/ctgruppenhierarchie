// CT Gruppenhierarchie – Oberfläche
// Liest Gruppendaten (über den lokalen Server) und stellt sie als Baum, Visualisierung
// und Liste der Mehrfachzuordnungen dar. Greift nur lesend auf CT zu.

// ---- Grundlagen, gespeicherte Einstellungen ----
const $ = (x) => document.getElementById(x),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
let CUR = null,
  REQ = 0,
  M = null,
  expanded = new Set(),
  vExpanded = new Set(),
  DISPLAY = new Set(),
  MATCH = new Set(),
  mode = "horizontal";
function prefs() {
  try {
    return JSON.parse(localStorage.getItem("ctv10") || "{}");
  } catch {
    return {};
  }
}
let P = prefs();
if (P.base) $("base").value = P.base;
// Die Visualisierung startet immer horizontal (umschaltbar, gilt dann bis zum Neuladen)
function save() {
  localStorage.setItem(
    "ctv10",
    JSON.stringify({
      base: $("base").value,
      type: $("type").value,
      visibility: $("visibility").value,
      status: $("status").value,
      multi: multiV(),
      search: $("search").value,
      expanded: [...expanded],
      mode,
    }),
  );
}
function opt(v, t) {
  return `<option value="${esc(v)}">${esc(t)}</option>`;
}
function lv(v) {
  return (
    { hidden: "Versteckt", intern: "Intern", public: "Öffentlich", restricted: "Eingeschränkt" }[
      v
    ] || v
  );
}

// ---- Verbindung: Laden, Löschen, Trennen ----
function clearData() {
  M = null;
  CUR = null;
  BACK = [];
  $("refresh").classList.add("hidden");
  expanded = new Set();
  vExpanded = new Set();
  DISPLAY = new Set();
  MATCH = new Set();
  [
    "tree",
    "stand",
    "forest",
    "stats",
    "chips",
    "user",
    "conn",
    "treeCount",
    "soloCount",
    "visCount",
    "soloForest",
    "visSoloCount",
    "multiList",
    "multiCount",
    "multiF",
    "type",
    "visibility",
    "status",
    "tooltip",
  ].forEach((id) => ($(id).innerHTML = ""));
  $("tooltip").classList.add("hidden");
  $("app").classList.add("hidden");
}
function resetPrefs(base) {
  $("search").value = "";
  P = { base, mode };
  try {
    localStorage.setItem("ctv10", JSON.stringify(P));
  } catch {
    // Speichern nicht möglich (z. B. privates Fenster): Einstellungen gelten dann nur bis zum
    // Schließen, die App funktioniert trotzdem
  }
}
async function load(fresh) {
  // Extension: CT-Adresse ist die eigene, angemeldet wird über die CT-Sitzung (kein Token)
  const ext = CT_MODE === "extension";
  let base = ext ? location.origin : $("base").value.trim(),
    token = ext ? "" : $("token").value.trim();
  if (!base) throw Error("Bitte CT-Adresse eingeben, z. B. https://deine-gemeinde.church.tools");
  if (!ext && !token) throw Error("Bitte Login-Token eingeben.");
  let prevBase = CUR ? CUR.base : prefs().base || "";
  let isNew = fresh || !CUR || CUR.base !== base || CUR.token !== token;
  if (isNew) {
    clearData();
    if (prevBase && prevBase !== base) resetPrefs(base);
  }
  let my = ++REQ,
    j;
  $("msg").textContent = "Daten werden geladen …";
  $("msg").className = "note";
  try {
    j = await loadGroupData(base, token);
  } catch (e) {
    if (my !== REQ) return;
    throw e;
  }
  if (my !== REQ) return;
  if (!j.ok) throw Error(j.error);
  M = j;
  CUR = { base, token };
  setup(isNew);
  if (isNew) {
    vExpanded = new Set(
      Object.values(M.byId)
        .filter((g) => g.childIds.length)
        .map((g) => g.id),
    );
    NEEDFIT = true; // neu geladen: so weit herauszoomen, dass alles zu sehen ist
    renderForest();
  }
  $("refresh").classList.remove("hidden");
  $("app").classList.remove("hidden");
  $("msg").textContent = "✓ Verbindung erfolgreich";
  $("msg").className = "ok";
  $("conn").className = "ok";
  $("conn").textContent = `● CT verbunden · ${j.groups.length} Gruppen · Stand ${j.updatedAt}`;
  $("user").innerHTML =
    `Nutzer-ID: <b>${esc(j.userId)}</b><br>Nutzername: <b>${esc(j.userName || "Nicht verfügbar")}</b>`;
  $("modal").classList.add("hidden");
  fitIfNeeded(); // erst jetzt ist die Ansicht sichtbar und messbar
}

// ---- Suche und Filter ----
function searchHits(g) {
  let q = $("search").value.trim().toLowerCase();
  if (!q) return [];
  return Object.entries(g.searchFields || {})
    .filter(([k, v]) =>
      String(v || "")
        .toLowerCase()
        .includes(q),
    )
    .map(([k]) => k);
}
function match(g, except = "") {
  let hits = searchHits(g),
    q = $("search").value.trim(),
    t = $("type").value,
    v = $("visibility").value,
    s = $("status").value;
  if (q && !hits.length) return false;
  if (except !== "type" && t && String(g.groupTypeId) !== t) return false;
  if (except !== "visibility" && v && g.visibility !== v) return false;
  if (except !== "status" && s && String(g.groupStatusId) !== s) return false;
  if (except !== "multi" && multiV() && !isMulti(g)) return false;
  return true;
}
// Ein/Aus-Filter „Nur Gruppen mit Mehrfachzuordnung“ (Hakenkästchen): "multi" oder ""
const multiV = () => ($("multiF").checked ? "multi" : "");
const setMulti = (v) => ($("multiF").checked = v === "multi");
function facets(
  t = $("type").value,
  v = $("visibility").value,
  s = $("status").value,
  mm = multiV(),
) {
  let C = (ex, k) => {
      let o = {};
      M.groups.filter((g) => match(g, ex)).forEach((g) => (o[g[k]] = (o[g[k]] || 0) + 1));
      return o;
    },
    tc = C("type", "groupTypeId"),
    vc = C("visibility", "visibility"),
    sc = C("status", "groupStatusId");
  $("type").innerHTML =
    opt("", `Alle Gruppentypen (${M.groups.filter((g) => match(g, "type")).length})`) +
    M.groupTypes.map((x) => opt(x.id, `${x.name} (${tc[x.id] || 0})`)).join("");
  $("visibility").innerHTML =
    opt("", `Alle Sichtbarkeiten (${M.groups.filter((g) => match(g, "visibility")).length})`) +
    Object.keys(M.counts.visibility)
      .map((x) => opt(x, `${lv(x)} (${vc[x] || 0})`))
      .join("");
  $("status").innerHTML =
    opt("", `Alle Gruppenstatus (${M.groups.filter((g) => match(g, "status")).length})`) +
    Object.keys(M.counts.status)
      .map((x) => opt(x, `${M.statusNames[x] || "Status " + x} (${sc[x] || 0})`))
      .join("");
  $("multiCount2").textContent = `(${M.groups.filter((g) => match(g, "multi") && isMulti(g)).length})`;
  $("type").value = t;
  $("visibility").value = v;
  $("status").value = s;
  setMulti(mm);
}
// Status „aktiv“: Beim Start werden nur aktive Gruppen angezeigt
function activeStatus() {
  return (
    Object.keys(M.statusNames).find((k) => M.statusNames[k].trim().toLowerCase() === "aktiv") ||
    ""
  );
}
function setup(first) {
  P = prefs();
  $("search").value = P.search || "";
  expanded = new Set((P.expanded || []).map(Number));
  facets(P.type || "", P.visibility || "", first ? activeStatus() : P.status || "", P.multi || "");
  render();
  if (first && (!P.expanded || !P.expanded.length)) {
    expandAllBoth();
  }
}

// ---- Anzeige: Übersicht (Baum) und Statistik ----
function render() {
  let sel = [$("type").value, $("visibility").value, $("status").value, multiV()];
  facets(...sel);
  MATCH = new Set(M.groups.filter((g) => match(g)).map((g) => g.id));
  DISPLAY = new Set(MATCH);
  for (let id of MATCH) {
    let st = [...(M.byId[id]?.parentIds || [])],
      seen = new Set();
    while (st.length) {
      let p = st.pop();
      if (seen.has(p)) continue;
      seen.add(p);
      DISPLAY.add(p);
      st.push(...(M.byId[p]?.parentIds || []));
    }
  }
  let roots = M.roots.filter((x) => DISPLAY.has(x));
  $("tree").innerHTML =
    roots.map((x) => tnode(x, new Set())).join("") ||
    '<li class="empty">Keine passenden Hierarchiegruppen.</li>';
  let solos = M.standalone.filter((x) => MATCH.has(x));
  $("stand").innerHTML =
    solos.map((x) => line(M.byId[x])).join("") ||
    '<p class="empty">Keine passenden alleinstehenden Gruppen.</p>';
  $("treeCount").textContent =
    `${[...DISPLAY].filter((x) => M.hierarchieIds.includes(x)).length} dargestellt`;
  $("soloCount").textContent = `${solos.length} dargestellt`;
  let ctx = [...DISPLAY].filter((x) => !MATCH.has(x) && !M.byId[x]?.placeholder).length;
  // Statistik: zählt nur die Treffer von Filter und Suche, nicht die ausgegraut
  // eingeblendeten Obergruppen. Gruppenstämme = angezeigte Stämme mit mindestens einem Treffer.
  const hits = [...MATCH],
    inHier = new Set(M.hierarchieIds),
    alone = new Set(M.standalone),
    st = {
      hier: hits.filter((x) => inHier.has(x)).length,
      solo: hits.filter((x) => alone.has(x)).length,
      stems: M.roots.filter((x) => DISPLAY.has(x)).length,
      multi: hits.filter((x) => isMulti(M.byId[x])).length,
      links: hits.reduce((n, x) => n + (M.byId[x].parentIds || []).length, 0),
    };
  $("stats").innerHTML =
    `<span><b>${MATCH.size}${ctx ? "*" : ""} / ${M.groups.length}</b> Gruppen</span><span><b>${st.hier}</b> hierarchisch</span><span><b>${st.solo}</b> alleinstehend</span><span><b>${st.stems}</b> Gruppenstämme</span><span><b>${st.multi}</b> mit mehreren Obergruppen</span><span><b>${st.links}</b> Beziehungen</span>`;
  chips();
  renderForest();
  renderMulti();
  placeBack();
  save();
}
function mark(text) {
  let q = $("search").value.trim();
  text = String(text ?? "");
  if (!q) return esc(text);
  let low = text.toLowerCase(),
    needle = q.toLowerCase(),
    out = "",
    p = 0,
    i;
  while ((i = low.indexOf(needle, p)) >= 0) {
    out +=
      esc(text.slice(p, i)) +
      '<mark class="search-hit">' +
      esc(text.slice(i, i + q.length)) +
      "</mark>";
    p = i + q.length;
  }
  return out + esc(text.slice(p));
}
function hitInfo(g) {
  let h = searchHits(g),
    shown = new Set(["name", "groupType", "status", "visibility"]),
    hidden = h.filter((x) => !shown.has(x));
  if (!hidden.length) return "";
  let labels = {
    description: "Beschreibung",
    homepage: "Homepage",
    category: "Kategorie",
    campus: "Campus",
    meetingTime: "Treffzeit",
  };
  return hidden.length === 1
    ? `<span class="match-note">🔎 Treffer in ${labels[hidden[0]] || "Metadaten"}</span>`
    : `<span class="match-note">🔎 ${hidden.length} Metadaten-Treffer</span>`;
}
function tipAttrs(g) {
  return g.description ? ` data-tip="${encodeURIComponent(g.description)}"` : "";
}
function shownName(g) {
  return mark(g.name);
}
function nameEl(g, cls = "") {
  return g.placeholder
    ? `<span class="${cls} locked" title="Keine Berechtigung für diese Gruppe">🔒 ${esc(g.name)}</span>`
    : `<a class="${cls}" href="${esc(g.frontendUrl)}" target="_blank">${shownName(g)}</a>`;
}
function descIcon(g) {
  return g.description
    ? '<span class="desc-icon" aria-label="Beschreibung vorhanden">💬</span>'
    : "";
}
function badge(g) {
  if (g.placeholder) return `<span class="badge">Keine Berechtigung · ID ${esc(g.id)}</span>`;
  return `<span class="badge">${mark(g.groupTypeName)}</span><span class="badge status">${mark(g.groupStatusName)}</span><span class="badge">${mark(lv(g.visibility))}</span>`;
}
function line(g) {
  return `<div class="node ${searchHits(g).length ? "search-row" : ""}"${tipAttrs(g)}><span class="sp"></span><a class="link" href="${esc(g.frontendUrl)}" target="_blank">${shownName(g)}</a>${descIcon(g)}${badge(g)}${hitInfo(g)}</div>`;
}

// ---- Mehrfachzuordnungen ----
function isMulti(g) {
  return (g?.parentIds || []).length > 1;
}
function gname(id) {
  let g = M.byId[id];
  return g ? (g.placeholder ? "🔒 " + g.name : g.name) : "ID " + id;
}
function multiHint(g, parent) {
  if (!isMulti(g)) return "";
  let others = g.parentIds.filter((p) => p !== parent);
  return `<span class="multi" title="${esc("Obergruppen: " + g.parentIds.map(gname).join(", "))}">🔗 auch unter: ${others.map((p) => jumpEl(p)).join(", ")}</span>`;
}
function jumpEl(id, tab = "", bold = false) {
  let t = esc(gname(id));
  return `<button class="jump" data-jump="${id}"${tab ? ` data-tab="${tab}"` : ""} title="In der App zu dieser Gruppe springen">${bold ? "<b>" + t + "</b>" : t}</button>`;
}
function dupHint(g, via) {
  return via && !isMulti(g)
    ? `<span class="dup" title="${esc("Wird mehrfach angezeigt, weil " + gname(via) + " mehrere Obergruppen hat")}">↻ mehrfach über ${esc(gname(via))}</span>`
    : "";
}
function paths(id, seen = new Set()) {
  let g = M.byId[id];
  if (!g || seen.has(id)) return [[id]];
  let ps = (g.parentIds || []).filter((p) => M.byId[p]);
  if (!ps.length) return [[id]];
  let ns = new Set(seen);
  ns.add(id);
  let out = [];
  for (let p of ps)
    for (let pt of paths(p, ns)) {
      out.push([...pt, id]);
      if (out.length >= 20) return out;
    }
  return out;
}
function renderMulti() {
  let L = M.groups
    .filter((g) => MATCH.has(g.id) && isMulti(g))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  $("multiCount").textContent = `${L.length} ${L.length === 1 ? "Gruppe" : "Gruppen"}`;
  $("multiList").innerHTML =
    L.map(
      (g) =>
        `<div class="mrow" data-gid="${g.id}"><div>${nameEl(g, "link")}${badge(g)}<span class="multi">🔗 ${g.parentIds.length} Obergruppen</span></div><ul class="mpaths">${g.parentIds
          .map(
            (p) =>
              `<li>${paths(p)
                .map(
                  (pt) =>
                    pt.map((x) => jumpEl(x, "tabList")).join(" › ") +
                    " › " +
                    jumpEl(g.id, "tabList", true),
                )
                .join("<br>")}</li>`,
          )
          .join("")}</ul></div>`,
    ).join("") || '<p class="empty">Keine passenden Gruppen mit mehreren Obergruppen.</p>';
}

// ---- Sprung zu Gruppen und Zurück ----
let BACK = [];
function curTab() {
  return ["tabList", "tabVis", "tabMulti"].find((t) => $(t).classList.contains("active"));
}
function openTab(t) {
  showTab(t);
  if (t === "tabVis") renderForest();
  if (t === "tabMulti") renderMulti();
  placeBack();
}
function filterState() {
  return {
    search: $("search").value,
    type: $("type").value,
    visibility: $("visibility").value,
    status: $("status").value,
    multiF: multiV(),
  };
}
function ancestors(id) {
  let out = new Set(),
    st = [...(M.byId[id]?.parentIds || [])];
  while (st.length) {
    let p = st.pop();
    if (out.has(p) || !M.byId[p]) continue;
    out.add(p);
    st.push(...(M.byId[p].parentIds || []));
  }
  return out;
}
function paneSel(t) {
  return t === "tabVis" ? "#forest" : t === "tabMulti" ? "#multiList" : "#tree";
}
function nameAnchor(el) {
  return el.querySelector(":scope>a,:scope>.link,:scope>.vname,:scope>.locked") || el;
}
function focusEl(el) {
  if (!el) return;
  (el.tagName === "LI" ? nameAnchor(el) : el).scrollIntoView({
    block: "center",
    inline: "center",
    behavior: "smooth",
  });
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 2200);
}
function targetEl(b) {
  return document.querySelector(`${paneSel(b.toTab)} [data-gid="${b.to}"]`);
}
function placeBack() {
  document.querySelectorAll(".backinline").forEach((x) => x.remove());
  let b = BACK[BACK.length - 1];
  if (!b || !M || curTab() !== b.toTab) return;
  let el = targetEl(b);
  if (!el) return;
  let btn = document.createElement("button");
  btn.className = "backinline";
  btn.dataset.back = "1";
  btn.title = "Zur Stelle vor dem Sprung zurück";
  btn.textContent = "↩ zurück zu " + gname(b.from.gid);
  nameAnchor(el).after(btn);
}
function jump(id, tab, from) {
  if (!M || !M.byId[id]) return;
  let cur = curTab(),
    t = tab || cur;
  if (t === "tabMulti") t = "tabList";
  BACK.push({ tab: cur, f: filterState(), from, to: id, toTab: t });
  if (!DISPLAY.has(id)) {
    ["search", "type", "visibility", "status"].forEach((x) => ($(x).value = ""));
    setMulti("");
    render();
  }
  ancestors(id).forEach((x) => {
    expanded.add(x);
    vExpanded.add(x);
  });
  render();
  openTab(t);
  focusEl(targetEl(BACK[BACK.length - 1]));
}
function goBack() {
  let b = BACK.pop();
  if (!b || !M) {
    placeBack();
    return;
  }
  let f = b.f,
    fr = b.from;
  facets(f.type, f.visibility, f.status, f.multiF);
  $("search").value = f.search;
  if (fr.ctx !== "multi")
    ancestors(fr.gid).forEach((x) => {
      expanded.add(x);
      vExpanded.add(x);
    });
  render();
  openTab(b.tab);
  let sel =
    fr.ctx === "multi"
      ? `#multiList [data-gid="${fr.gid}"]`
      : `${fr.ctx === "forest" ? "#forest" : "#tree"} [data-gid="${fr.gid}"][data-pid="${fr.pid}"]`;
  focusEl(
    document.querySelector(sel) ||
      document.querySelector(`${paneSel(b.tab)} [data-gid="${fr.gid}"]`),
  );
}
function tnode(id, path, parent, via) {
  let g = M.byId[id];
  if (!g || path.has(id)) return "";
  let kids = g.childIds.filter((x) => DISPLAY.has(x)),
    open = expanded.has(id),
    np = new Set(path),
    nv = isMulti(g) ? id : via;
  np.add(id);
  return `<li class="node ${MATCH.has(id) ? "" : "context"} ${searchHits(g).length ? "search-row" : ""}" data-gid="${id}" data-pid="${parent ?? ""}"${tipAttrs(g)}>${kids.length ? `<button class="tog" data-tree="${id}">${open ? "−" : "+"}</button>` : '<span class="sp"></span>'}${nameEl(g, "link")}${descIcon(g)}${badge(g)}${multiHint(g, parent)}${dupHint(g, via)}${hitInfo(g)}${kids.length ? `<ul class="${open ? "" : "hidden"}">${kids.map((x) => tnode(x, np, id, nv)).join("")}</ul>` : ""}</li>`;
}
// Wirksame Filter als [Feld, Beschriftung]
function activeFilters() {
  let a = [];
  if ($("search").value) a.push(["search", "Suche: " + $("search").value]);
  for (let [id, l] of [
    ["type", "Typ"],
    ["visibility", "Sichtbarkeit"],
    ["status", "Status"],
  ])
    if ($(id).value)
      a.push([id, l + ": " + $(id).selectedOptions[0].textContent.replace(/ \(\d+\)$/, "")]);
  if (multiV()) a.push(["multiF", "Nur Mehrfachzuordnung"]);
  return a;
}
function chips() {
  let a = activeFilters();
  // zugeklappt: in der Kopfzeile zeigen, welche Filter wirken
  $("filterSummary").textContent =
    !filterOpen() && a.length ? `(${a.length} aktiv: ${a.map((x) => x[1]).join(", ")})` : "";
  $("chips").innerHTML = a.length
    ? a
        .map((x) => `<span class="chip">${esc(x[1])}<button data-clear="${x[0]}">×</button></span>`)
        .join("") + '<button id="reset" class="reset">Alle Filter zurücksetzen</button>'
    : "";
}

// ---- Visualisierung ----
function renderForest() {
  let roots = M.roots.filter((x) => DISPLAY.has(x));
  $("forest").className = "forest " + mode;
  $("modeH").classList.toggle("active", mode === "horizontal");
  $("modeV").classList.toggle("active", mode === "vertical");
  $("forest").innerHTML =
    roots.map((id) => stem(id)).join("") || '<p class="empty">Keine passenden Gruppenstämme.</p>';
  let solos = M.standalone.filter((x) => MATCH.has(x));
  $("soloForest").innerHTML =
    solos.map((id) => stem(id)).join("") ||
    '<p class="empty">Keine passenden alleinstehenden Gruppen.</p>';
  $("visSoloCount").textContent = `${solos.length} ${solos.length === 1 ? "Gruppe" : "Gruppen"}`;
  $("visCount").textContent = `${roots.length} Gruppenstämme`;
  placeBack();
  fitIfNeeded();
}

// ---- Visualisierung: Zoomen und Verschieben ----
let ZOOM = 1,
  NEEDFIT = false;
const ZMIN = 0.1,
  ZMAX = 2,
  ZSTEP = 1.25;
const vArea = () => $("forest").parentElement;
// Zoomt auf z; der Punkt (cx, cy) im Fenster bleibt dabei an seiner Stelle (sonst die Mitte)
function setZoom(z, cx, cy) {
  let a = vArea(),
    r = a.getBoundingClientRect();
  z = Math.min(ZMAX, Math.max(ZMIN, z));
  let mx = cx == null ? a.clientWidth / 2 : cx - r.left,
    my = cy == null ? a.clientHeight / 2 : cy - r.top,
    px = (a.scrollLeft + mx) / ZOOM,
    py = (a.scrollTop + my) / ZOOM;
  ZOOM = z;
  $("forest").style.zoom = z;
  a.scrollLeft = px * z - mx;
  a.scrollTop = py * z - my;
  $("zoomVal").textContent = Math.round(z * 100) + " %";
}
// Nach dem Laden bzw. Umschalten einmal einpassen, sobald die Visualisierung sichtbar ist
function fitIfNeeded() {
  if (NEEDFIT && vArea().clientWidth) {
    NEEDFIT = false;
    zoomFit();
  }
}
// So weit herauszoomen, dass alle Gruppenstämme in der BREITE ganz zu sehen sind (höchstens
// 100 %); nach unten wird gescrollt
function zoomFit() {
  let a = vArea(),
    f = $("forest"),
    cs = getComputedStyle(a);
  if (!a.clientWidth) return;
  f.style.zoom = 1;
  let w = f.scrollWidth,
    aw = a.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  ZOOM = 1;
  setZoom(Math.min(1, w ? aw / w : 1));
  // Schrift wird beim Verkleinern nicht exakt mitskaliert: so lange nachregeln, bis alles passt
  for (let i = 0; i < 5; i++) {
    let r = a.clientWidth / a.scrollWidth;
    if (r >= 1) break;
    setZoom(ZOOM * r * 0.98);
  }
  a.scrollLeft = 0;
  a.scrollTop = 0;
}
$("zoomIn").onclick = () => setZoom(ZOOM * ZSTEP);
$("zoomOut").onclick = () => setZoom(ZOOM / ZSTEP);
$("zoomFit").onclick = () => zoomFit();
// Strg + Mausrad (auch Zwei-Finger-Geste auf dem Touchpad) zoomt; Mausrad allein scrollt
vArea().addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setZoom(ZOOM * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
  },
  { passive: false },
);
// Ziehen mit gedrückter Maustaste verschiebt die Ansicht. Wer dabei auf einem Gruppennamen
// losgelassen hat, öffnet die Gruppe nicht versehentlich.
let PAN = null;
vArea().addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" || e.button !== 0 || e.target.closest("button, input, select"))
    return;
  let a = vArea();
  // nicht auf den Bildlaufleisten
  if (e.target === a && (e.offsetX >= a.clientWidth || e.offsetY >= a.clientHeight)) return;
  PAN = { x: e.clientX, y: e.clientY, l: a.scrollLeft, t: a.scrollTop, moved: false };
});
window.addEventListener("pointermove", (e) => {
  if (!PAN) return;
  let dx = e.clientX - PAN.x,
    dy = e.clientY - PAN.y;
  if (!PAN.moved && Math.hypot(dx, dy) < 5) return;
  PAN.moved = true;
  let a = vArea();
  a.classList.add("panning");
  a.scrollLeft = PAN.l - dx;
  a.scrollTop = PAN.t - dy;
  e.preventDefault();
});
window.addEventListener("pointerup", () => {
  if (!PAN) return;
  vArea().classList.remove("panning");
  if (PAN.moved) {
    // den Klick, der auf das Loslassen folgt, nicht als Klick auf eine Gruppe werten
    const eat = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => {
      window.removeEventListener("click", eat, { capture: true });
      PAN = null;
    }, 0);
  } else PAN = null;
});
// Zwei Finger auseinander/zusammen (Handy, Tablet, Touchscreen) zoomen
let PINCH = null;
const fingers = (t) => ({
  d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY),
  x: (t[0].clientX + t[1].clientX) / 2,
  y: (t[0].clientY + t[1].clientY) / 2,
});
vArea().addEventListener(
  "touchstart",
  (e) => {
    if (e.touches.length === 2) PINCH = { ...fingers(e.touches), z: ZOOM };
  },
  { passive: true },
);
vArea().addEventListener(
  "touchmove",
  (e) => {
    if (!PINCH || e.touches.length !== 2) return;
    e.preventDefault();
    let f = fingers(e.touches);
    if (PINCH.d) setZoom((PINCH.z * f.d) / PINCH.d, f.x, f.y);
  },
  { passive: false },
);
vArea().addEventListener("touchend", (e) => {
  if (e.touches.length < 2) PINCH = null;
});
function stem(id) {
  let g = M.byId[id],
    kids = g.childIds.filter((x) => DISPLAY.has(x)),
    open = vExpanded.has(id);
  return `<section class="stem"><div class="stem-title ${MATCH.has(id) ? "" : "context"} ${searchHits(g).length ? "search-row" : ""}" data-gid="${id}" data-pid=""${tipAttrs(g)}>${kids.length ? `<button class="vtoggle" data-v="${id}">${open ? "−" : "+"}</button>` : ""}${nameEl(g)}${descIcon(g)}${hitInfo(g)}${metaLine(g)}</div><div class="stem-body">${open && kids.length ? `<div class="vchildren">${kids.map((x) => vitem(x, new Set([id]), id, 0)).join("")}</div>` : ""}</div></section>`;
}
// Zeile mit Gruppentyp, Status und Sichtbarkeit (bzw. Hinweis bei 🔒-Platzhaltern)
function metaLine(g) {
  return `<div class="vmeta info">${g.placeholder ? `Keine Berechtigung · ID ${esc(g.id)}` : `${mark(g.groupTypeName)} · ${mark(g.groupStatusName)} · ${mark(lv(g.visibility))}`}</div>`;
}
function vitem(id, path, parent, via) {
  let g = M.byId[id];
  if (!g || path.has(id)) return "";
  let np = new Set(path),
    nv = isMulti(g) ? id : via;
  np.add(id);
  let kids = g.childIds.filter((x) => DISPLAY.has(x)),
    open = vExpanded.has(id);
  return `<div class="vitem"><div class="vcard ${MATCH.has(id) ? "" : "context"} ${searchHits(g).length ? "search-row" : ""}" data-gid="${id}" data-pid="${parent ?? ""}"${tipAttrs(g)}>${kids.length ? `<button class="vtoggle" data-v="${id}">${open ? "−" : "+"}</button>` : ""}${nameEl(g, "vname")}${descIcon(g)}${hitInfo(g)}${metaLine(g)}${isMulti(g) || (via && !isMulti(g)) ? `<div class="vmeta">${multiHint(g, parent)}${dupHint(g, via)}</div>` : ""}</div>${open && kids.length ? `<div class="vchildren">${kids.map((x) => vitem(x, np, id, nv)).join("")}</div>` : ""}</div>`;
}

// ---- Bedienelemente und Ereignisse ----
function closeModal() {
  if (M) $("modal").classList.add("hidden");
}
function friendly(e) {
  let m = e.message || String(e);
  if (/Verbindungsfehler \(CORS\)/.test(m))
    m =
      "Keine Verbindung zu CT. Entweder ist die CT-Adresse falsch, oder ein CT-Admin muss diese " +
      "Webseite erst freigeben: System-Einstellungen → Integrationen → Cross-Origin-Ressource-" +
      "Sharing, Eintrag „" +
      location.origin +
      "“.";
  else if (CT_MODE === "extension" && /401|unauthor/i.test(m))
    m = "Nicht angemeldet. Bitte in CT neu anmelden und die Seite neu laden.";
  else if (/401|unauthor/i.test(m))
    m = "Anmeldung fehlgeschlagen. Bitte prüfe deinen CT Login-Token.";
  else if (/403|forbidden/i.test(m))
    m = "Zugriff verweigert. Bitte prüfe die Berechtigungen des verwendeten CT-Benutzers.";
  else if (
    /Verbindungsfehler|timed out|refused|name or service|temporary failure|Failed to fetch|NetworkError/i.test(
      m,
    )
  )
    m = "CT-Instanz nicht erreichbar. Bitte prüfe die CT-Adresse und deine Netzwerkverbindung.";
  return m;
}
async function runLoad(btn, fresh) {
  try {
    btn.disabled = true;
    await load(fresh);
  } catch (e) {
    let m = friendly(e);
    $("msg").textContent = "✗ " + m;
    $("msg").className = "bad";
    if (!M) $("modal").classList.remove("hidden");
    if (M) {
      $("conn").textContent = "✗ Aktualisierung fehlgeschlagen: " + m;
      $("conn").className = "bad";
    }
  } finally {
    btn.disabled = false;
  }
}
$("connect").onclick = () => runLoad($("connect"), true);
$("refresh").onclick = () => runLoad($("refresh"));
$("disconnect").onclick = () => {
  REQ++;
  clearData();
  $("token").value = "";
  resetPrefs($("base").value.trim());
  $("msg").textContent = "Getrennt. Alle geladenen Daten wurden gelöscht.";
  $("msg").className = "note";
};
function closeNamed(id) {
  $(id).classList.add("hidden");
}
function openAbout() {
  $("about").classList.remove("hidden");
}
$("aboutBtn").onclick = openAbout;
$("aboutClose").onclick = () => closeNamed("about");
$("about").addEventListener("click", (e) => {
  if (e.target === $("about")) closeNamed("about");
});
document.querySelectorAll("[data-legal]").forEach((b) => (b.onclick = openAbout));
$("welcomeGo").onclick = () => {
  localStorage.setItem("ctg_welcome_v10", "1");
  closeNamed("welcome");
  $("modal").classList.remove("hidden");
};
if (!localStorage.getItem("ctg_welcome_v10")) {
  $("modal").classList.add("hidden");
  $("welcome").classList.remove("hidden");
}
$("settingsBtn").onclick = () => $("modal").classList.remove("hidden");
$("close").onclick = closeModal;
$("modal").onclick = (e) => {
  if (e.target === $("modal")) closeModal();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal();
    closeNamed("about");
  }
});
function expandableVisible() {
  return [...DISPLAY].filter((id) => (M.byId[id]?.childIds || []).some((c) => DISPLAY.has(c)));
}
function expandAllBoth() {
  let ids = expandableVisible();
  ids.forEach((x) => expanded.add(x));
  vExpanded = new Set(ids);
  render();
}
function collapseAllBoth() {
  expanded.clear();
  vExpanded.clear();
  render();
}
$("expand").onclick = () => {
  BACK = [];
  expandAllBoth();
};
$("collapse").onclick = () => {
  BACK = [];
  collapseAllBoth();
};
$("print").onclick = () => print();
["search", "type", "visibility", "status", "multiF"].forEach((x) =>
  $(x).addEventListener(x === "search" ? "input" : "change", () => {
    BACK = [];
    NEEDFIT = true; // neues Ergebnis: Zoom wieder auf die Breite anpassen
    render();
  }),
);
// Filterbereich auf-/zuklappen; der Zustand wird auf dem Gerät gemerkt (Start: zugeklappt)
const filterOpen = () => $("filterToggle").getAttribute("aria-expanded") === "true";
function setFilterOpen(open) {
  $("filterToggle").setAttribute("aria-expanded", String(open));
  $("filterBody").classList.toggle("hidden", !open);
  try {
    localStorage.setItem("ctg_filter_open", open ? "1" : "0");
  } catch {
    // ohne Speicher gilt der Zustand nur bis zum Schließen
  }
  if (M) chips();
}
$("filterToggle").onclick = () => setFilterOpen(!filterOpen());
// Zusatzinfos (Gruppentyp, Status, Sichtbarkeit) ein-/ausblenden; ebenfalls gemerkt
function setShowMeta(on) {
  $("showMeta").checked = on;
  document.querySelector("main").classList.toggle("no-meta", !on);
  try {
    localStorage.setItem("ctg_show_meta", on ? "1" : "0");
  } catch {
    // s. o.
  }
}
$("showMeta").onchange = () => setShowMeta($("showMeta").checked);
{
  let o = null,
    m = null;
  try {
    o = localStorage.getItem("ctg_filter_open");
    m = localStorage.getItem("ctg_show_meta");
  } catch {
    // s. o.
  }
  setFilterOpen(o === "1");
  setShowMeta(m !== "0");
}
function showTab(t) {
  [
    ["tabList", "listPane"],
    ["tabVis", "visPane"],
    ["tabMulti", "multiPane"],
  ].forEach(([b, p]) => {
    $(b).classList.toggle("active", b === t);
    $(p).classList.toggle("hidden", b !== t);
  });
}
$("tabList").onclick = () => showTab("tabList");
$("tabVis").onclick = () => {
  showTab("tabVis");
  renderForest();
};
$("tabMulti").onclick = () => {
  showTab("tabMulti");
  renderMulti();
};
$("modeH").onclick = () => {
  mode = "horizontal";
  NEEDFIT = true;
  renderForest();
  save();
};
$("modeV").onclick = () => {
  mode = "vertical";
  NEEDFIT = true;
  renderForest();
  save();
};
let tipTimer = null;
document.addEventListener("mouseover", (e) => {
  let el = e.target.closest("[data-tip]");
  if (!el) return;
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => {
    let text = decodeURIComponent(el.dataset.tip || "");
    if (!text) return;
    let t = $("tooltip");
    t.innerHTML = mark(text);
    t.classList.remove("hidden");
    let r = el.getBoundingClientRect(),
      x = Math.min(window.innerWidth - 450, r.left),
      y = Math.min(window.innerHeight - 140, r.bottom + 8);
    t.style.left = Math.max(8, x) + "px";
    t.style.top = Math.max(8, y) + "px";
  }, 300);
});
document.addEventListener("mouseout", (e) => {
  let el = e.target.closest("[data-tip]");
  if (el) {
    clearTimeout(tipTimer);
    $("tooltip").classList.add("hidden");
  }
});
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-back]")) {
    goBack();
    return;
  }
  let j = e.target.closest("[data-jump]");
  if (j) {
    e.preventDefault();
    let o = j.closest("[data-gid]"),
      ctx = j.closest("#multiList") ? "multi" : j.closest("#forest") ? "forest" : "tree";
    jump(+j.dataset.jump, j.dataset.tab, {
      gid: o ? +o.dataset.gid : +j.dataset.jump,
      pid: o ? o.dataset.pid || "" : "",
      ctx,
    });
    return;
  }
  let c = e.target.closest("[data-clear]");
  if (c) {
    BACK = [];
    if (c.dataset.clear === "multiF") setMulti("");
    else $(c.dataset.clear).value = "";
    NEEDFIT = true;
    render();
    return;
  }
  if (e.target.id === "reset") {
    BACK = [];
    $("search").value = "";
    $("type").value = "";
    $("visibility").value = "";
    $("status").value = ""; // wirklich alle Gruppen (beim Start gilt weiter „aktiv“)
    setMulti("");
    NEEDFIT = true;
    render();
    return;
  }
  let t = e.target.closest("[data-tree]");
  if (t) {
    BACK = [];
    let id = +t.dataset.tree;
    expanded.has(id) ? expanded.delete(id) : expanded.add(id);
    render();
    return;
  }
  let v = e.target.closest("[data-v]");
  if (v) {
    BACK = [];
    let id = +v.dataset.v;
    vExpanded.has(id) ? vExpanded.delete(id) : vExpanded.add(id);
    renderForest();
  }
});

// ---- Version, Verbindung zum lokalen Server (Lebenszeichen), Programmende ----
const VER = "__CT_VERSION__",
  // Anzeige „Version 1.0“; der Tag heißt intern „v1.0“
  VER_LABEL = VER.startsWith("__") ? "Entwicklungsversion" : "Version " + VER.replace(/^v/, "");
document.title = "CT Gruppenhierarchie " + VER_LABEL;
document.querySelectorAll(".app-version").forEach((e) => (e.textContent = VER_LABEL));
const CID = Math.random().toString(36).slice(2) + Date.now().toString(36);
let ENDED = false,
  HB = null;
function srv(path, keep) {
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: CID }),
    keepalive: !!keep,
    cache: "no-store",
  });
}
function ended(text) {
  if (ENDED) return;
  ENDED = true;
  clearInterval(HB);
  REQ++;
  clearData();
  $("token").value = "";
  ["modal", "about", "welcome", "idleWarn"].forEach((x) => $(x).classList.add("hidden"));
  $("endedText").textContent = text;
  $("ended").classList.remove("hidden");
}
async function beat() {
  if (ENDED) return;
  try {
    let j = await (await srv("/ping")).json();
    if (j.version && j.version !== VER) {
      srv("/bye", true);
      ended(
        `Es wurde eine neue Version (${j.version}) gestartet. Dieser Tab kann geschlossen werden.`,
      );
    }
  } catch (e) {
    ended(
      "Das Programm läuft nicht mehr. Bitte das Programm neu starten. Dieser Tab kann geschlossen werden.",
    );
  }
}
// Desktop-App: Links (z. B. zu Gruppen in CT) im normalen Browser öffnen
if (CT_MODE === "tauri") {
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='http']");
    if (!a) return;
    e.preventDefault();
    globalThis.__TAURI__.opener.openUrl(a.href);
  });
}

// Nur die Python-Version hat einen lokalen Server, der Lebenszeichen braucht
if (CT_MODE === "proxy") {
  HB = setInterval(beat, 20000);
  beat();
  addEventListener("pagehide", () => {
    if (!ENDED) srv("/bye", true);
  });
  addEventListener("pageshow", (e) => {
    if (e.persisted) beat();
  });
}

// ---- Sitzungs-Timeout bei Inaktivität ----
const IDLE_WARN = 58 * 60e3,
  IDLE_END = 60 * 60e3;
let lastAct = Date.now();
function act(e) {
  let w = !$("idleWarn").classList.contains("hidden");
  if (w && e && ["mousemove", "scroll", "wheel"].includes(e.type)) return;
  lastAct = Date.now();
  if (w) $("idleWarn").classList.add("hidden");
}
["mousemove", "mousedown", "keydown", "wheel", "scroll", "touchstart"].forEach((ev) =>
  addEventListener(ev, act, { passive: true, capture: true }),
);
$("idleGo").onclick = act;
function idleCheck() {
  // In der Extension regelt CT selbst die Anmeldung
  if (!M || ENDED || CT_MODE === "extension") return;
  let idle = Date.now() - lastAct;
  if (idle >= IDLE_END) {
    REQ++;
    clearData();
    $("token").value = "";
    resetPrefs($("base").value.trim());
    $("idleWarn").classList.add("hidden");
    $("msg").textContent = "Sitzung wegen Inaktivität beendet. Bitte erneut verbinden.";
    $("msg").className = "bad";
    $("modal").classList.remove("hidden");
  } else if (idle >= IDLE_WARN) $("idleWarn").classList.remove("hidden");
}
setInterval(idleCheck, 5000);

// ---- Kirchenjahr: Phasen des Saison-Designs (Kirchenjahr vor Jahreszeit) ----
// Rein nach dem Datum dieses Rechners, ohne Uhrzeit. Bewegliche Feste nach der Gaußschen
// Osterformel (gregorianisch); geprüft für 2026–2046 in tests/kirchenjahr.test.mjs.
// Ablauf (festgelegt vom Inhaber am 10.12.2026):
//   Weihnachten 24.12.–6.1. · Winter 7.1. bis vor Aschermittwoch · Ostern ab Aschermittwoch
//   (Passionszeit) bis vor Pfingsten, mit Stationen · Pfingsten So–Mo · Frühling bis 20.6. ·
//   Sommer 21.6.–31.8. · Spätsommer ab 1.9. bis vor Erntedank · Erntedank (1. So. im Oktober)
//   bis 14.10. · Reformation 15.10.–31.10. · Spätherbst bis Volkstrauertag · Advent ohne Kerze
//   ab dem Montag danach, Advent 1–4 bis 23.12. Fällt der 4. Advent auf den 24.12., zeigt
//   Weihnachten an diesem Tag zusätzlich vier Kerzen (lit: 4).
function ostersonntag(y) {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}
function kirchenjahrFeste(y) {
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n),
    o = ostersonntag(y),
    xmas = new Date(y, 11, 25),
    advent1 = plus(xmas, -(xmas.getDay() || 7) - 21), // 4. Sonntag vor dem 25.12.
    okt1 = new Date(y, 9, 1);
  return {
    aschermittwoch: plus(o, -46),
    palmsonntag: plus(o, -7),
    gruendonnerstag: plus(o, -3),
    karfreitag: plus(o, -2),
    karsamstag: plus(o, -1),
    ostersonntag: o,
    himmelfahrt: plus(o, 39),
    pfingstsonntag: plus(o, 49),
    pfingstmontag: plus(o, 50),
    erntedank: plus(okt1, (7 - okt1.getDay()) % 7), // 1. Sonntag im Oktober
    volkstrauertag: plus(advent1, -14),
    adventBeginn: plus(advent1, -13),
    advent1,
  };
}
// Liefert { season, lit?, station? } für ein Datum
function seasonOf(date = new Date()) {
  const y = date.getFullYear(),
    t = new Date(y, date.getMonth(), date.getDate()),
    D = (m, d) => new Date(y, m - 1, d),
    f = kirchenjahrFeste(y);
  if (t <= D(1, 6)) return { season: "weihnachten" };
  if (t < f.aschermittwoch) return { season: "winter" };
  if (t < f.pfingstsonntag) {
    const station =
      t < f.palmsonntag
        ? "passion"
        : t < f.gruendonnerstag
          ? "palmsonntag"
          : t < f.karfreitag
            ? "gruendonnerstag"
            : t < f.karsamstag
              ? "karfreitag"
              : t < f.ostersonntag
                ? "karsamstag"
                : t < f.himmelfahrt
                  ? "auferstehung"
                  : "himmelfahrt";
    return { season: "ostern", station };
  }
  if (t <= f.pfingstmontag) return { season: "pfingsten" };
  if (t <= D(6, 20)) return { season: "fruehling" };
  if (t <= D(8, 31)) return { season: "sommer" };
  if (t < f.erntedank) return { season: "spaetsommer" };
  if (t <= D(10, 14)) return { season: "erntedank" };
  if (t <= D(10, 31)) return { season: "reformation" };
  if (t < f.adventBeginn) return { season: "spaetherbst" };
  let lit = 0;
  for (let k = 0; k < 4; k++)
    if (t >= new Date(y, f.advent1.getMonth(), f.advent1.getDate() + 7 * k)) lit++;
  if (t <= D(12, 23)) return { season: "advent", lit };
  return t.getTime() === D(12, 24).getTime() && t.getDay() === 0
    ? { season: "weihnachten", lit: 4 }
    : { season: "weihnachten" };
}
// ---- Ende Kirchenjahr ----

const SVG_NS = "http://www.w3.org/2000/svg";
// Kinder auf dem Schlitten (eigene Zeichnung)
const SLED = `<g class="sled">
<path d="M44 24q-10 2-18-2q4 5-2 9" stroke="#f2c14e" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M36 44q0-18 12-20q12 2 12 20z" fill="#c0392b"/><rect x="40" y="27" width="16" height="4" rx="2" fill="#f2c14e"/>
<circle cx="48" cy="18" r="8" fill="#f3d2b3"/><path d="M39.5 17a8.5 8.5 0 0 1 17 0z" fill="#2f6fb3"/>
<rect x="39" y="15" width="18" height="3.5" rx="1.7" fill="#e8eef7"/><circle cx="48" cy="7.5" r="3" fill="#fff"/>
<circle cx="51" cy="19" r="1" fill="#3a2a20"/><path d="M50 22.5q1.6 1.2 3 0" stroke="#3a2a20" fill="none"/>
<path d="M54 33q10 2 16 6" stroke="#a5301f" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M62 44q0-14 10-15q10 1 10 15z" fill="#2e8b57"/><circle cx="72" cy="24" r="6.5" fill="#f3d2b3"/>
<path d="M65 23.5a7 7 0 0 1 14 0z" fill="#d94b4b"/><rect x="64.5" y="21.5" width="15" height="3" rx="1.5" fill="#fff"/>
<path d="M79 21l6-5" stroke="#d94b4b" stroke-width="3" stroke-linecap="round"/><circle cx="86" cy="15" r="2.4" fill="#fff"/>
<circle cx="75" cy="25" r=".9" fill="#3a2a20"/><path d="M74 28q1.5 1 2.8 0" stroke="#3a2a20" fill="none"/>
<path d="M80 38q12-4 18 6" stroke="#7a4a1e" stroke-width="1.5" fill="none"/><circle cx="80" cy="37.5" r="2.6" fill="#f2c14e"/>
<rect x="28" y="43" width="70" height="5" rx="2" fill="#b5793d"/><rect x="28" y="43" width="70" height="1.6" rx="1" fill="#d9a066"/>
<path d="M36 48v7M56 48v7M76 48v7M92 48v6" stroke="#8a5a2b" stroke-width="3"/>
<path d="M24 56h76q10 0 10-9q0-5-5-5" stroke="#5b3a1a" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>`;
const HILL = "M0 22C200 0 360 8 520 26S900 58 1280 40";
// Saison-Deko: Advent (1–4 Kerzen) und Winter zeichnet diese Datei selbst (Sterne, Kranz,
// Rodelhang, Schneefall); alle übrigen Phasen bekommen ein Kopfzeilen-Bild aus saison-bilder.js.
function seasonDeco(s, bild) {
  document.querySelectorAll(".season-deco").forEach((e) => e.remove());
  if (!s) return;
  const root = document.getElementById("ctgh") || document.body,
    header = document.querySelector("header"),
    calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
    el = (tag, cls) => Object.assign(document.createElement(tag), { className: cls }),
    wreath = (lit, label) => {
      const w = el("div", "season-deco season-wreath"),
        c = el("div", "candles");
      w.title = label;
      w.append(Object.assign(el("span", ""), { textContent: label }), c);
      for (let i = 0; i < 4; i++) c.append(el("i", i < lit ? "lit" : ""));
      header.querySelector(".row").prepend(w);
    };
  if (bild) {
    const sc = el("div", "season-deco season-scene");
    sc.innerHTML = `<svg viewBox="0 0 1280 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${bild.svg}</svg>`;
    header.prepend(sc);
    // Advent ohne Kerze; Heiligabend am 4. Advent zusätzlich mit vier Kerzen
    if (s.season === "advent") wreath(0, "Bald ist Advent");
    if (s.season === "weihnachten" && s.lit === 4) wreath(4, "4. Advent");
    return;
  }
  // Sterne in der Kopfzeile
  const stars = el("div", "season-deco season-stars");
  for (let i = 0; i < 30; i++) {
    const st = el("i", "");
    st.style.left = Math.random() * 100 + "%";
    st.style.top = Math.random() * 90 + "%";
    st.style.animationDelay = -Math.random() * 3 + "s";
    stars.append(st);
  }
  header.prepend(stars);
  if (s.season === "advent") wreath(s.lit, s.lit + ". Advent");
  else {
    // Rodelhang mit Tannen; die Kinder fahren alle 14 Sekunden den Hang hinunter
    const land = el("div", "season-deco season-land"),
      trees = [90, 130, 160, 1040, 1080, 1200]
        .map((x, i) => {
          const k = [1, 0.8, 0.65, 0.75, 1, 0.85][i];
          return `<g transform="translate(${x} ${30 - (i < 3 ? 14 : -4)}) scale(${k})"><path d="M0 0L-13 34H13Z" fill="#2f6b4f"/><path d="M0 0L-7 12H7Z" fill="#fff" opacity=".9"/></g>`;
        })
        .join("");
    land.innerHTML = `<svg viewBox="0 0 1280 60" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Kinder rodeln einen verschneiten Hang hinunter">
<path class="snow1" d="${HILL}V60H0z"/><path class="snow2" d="M0 40C300 30 600 52 900 44S1200 36 1280 48V60H0z"/>${trees}
<g><g transform="translate(-40 -36) scale(.62)">${SLED}</g><animateMotion dur="14s" repeatCount="indefinite" rotate="auto" path="${HILL}" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".5 0 1 1" begin="-8.5s"/></g></svg>`;
    header.after(land);
    if (calm) land.querySelector("svg").pauseAnimations();
  }
  // Schneefall
  const snow = el("div", "season-deco season-snow");
  for (let i = 0; i < 60; i++) {
    const f = el("i", ""),
      z = 2 + Math.random() * 4,
      d = 7 + Math.random() * 9;
    Object.assign(f.style, {
      left: Math.random() * 100 + "%",
      width: z + "px",
      height: z + "px",
      opacity: 0.5 + Math.random() * 0.5,
      animationDuration: d + "s",
      animationDelay: -Math.random() * d + "s",
    });
    snow.append(f);
  }
  root.append(snow);
}

// ---- Design: Hell, Dunkel oder Automatisch (wie das Betriebssystem), dazu der Haken Saison ----
// Die Wahl wird nur im Browser gespeichert. In der CT-Extension gilt sie nur für den
// App-Bereich (#ctgh), CT selbst bleibt unverändert. Gedruckt wird immer hell und ohne Deko.
// In der Extension kommt Hell oder Dunkel immer aus CT; wählbar ist dort nur der Haken Saison.
const EXT_DESIGN = CT_MODE === "extension",
  DESIGNS = ["light", "dark", "auto"],
  darkMQ = matchMedia("(prefers-color-scheme: dark)");
if (EXT_DESIGN) $("designCt").classList.remove("hidden");
let designMem = "light",
  seasonMem = false;
function store(get, key, val) {
  try {
    if (get) return localStorage.getItem(key);
    localStorage.setItem(key, val);
  } catch {
    // Speichern nicht möglich: Wahl gilt bis zum Neuladen
  }
  return null;
}
function designChoice() {
  let d = store(true, "ctg_design");
  const s = store(true, "ctg_season");
  // bis v1.2 war „Saison“ eine eigene Wahl und immer dunkel: wird zu Dunkel mit Haken
  if (d === "season") {
    d = "dark";
    store(false, "ctg_design", d);
    store(false, "ctg_season", "an");
    seasonMem = true;
  } else if (s) seasonMem = s === "an";
  if (DESIGNS.includes(d)) designMem = d;
  return designMem;
}
// Hell oder dunkel laut CT. Beobachtet am 10.12.2026 im Programmcode von CT (nicht offiziell
// dokumentiert): CT merkt sich die Wahl pro Browser unter „theme“ (light, dark oder system) und
// setzt am <body> die Klasse „light“ oder „dark“. Bei „system“ prüft CT das Betriebssystem nur
// beim Laden und Umschalten; deshalb verfolgen wir es in diesem Fall selbst.
function ctDark() {
  const t = store(true, "theme");
  // CT schreibt beim Umschalten zuerst „theme“ und setzt danach die Klasse
  if (t === "dark" || t === "light") return t === "dark";
  if (t === "system") return darkMQ.matches;
  const b = document.body.classList;
  return b.contains("dark") || (!b.contains("light") && darkMQ.matches);
}
let decoKey = "";
// ---- Meeresrauschen (Haken, nur im Sommer, anfangs aus) ----
// Der Ton entsteht im Browser selbst (Web Audio): gefiltertes Rauschen, dessen Lautstärke und
// Klangfarbe in langsamen Wellen an- und abschwillt. Keine Tondatei, kein fremder Server.
// Browser spielen Ton erst nach einer Bedienung der Seite; bis dahin wartet das Rauschen auf
// den ersten Klick oder Tastendruck. In einem verborgenen Tab ruht es.
let seaMem = store(true, "ctg_meer") === "an",
  seaWant = false,
  sea = null;
function meer(on) {
  seaWant = on;
  if (!on) {
    if (sea) sea.ctx.suspend();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!sea) {
    const ctx = new AC(),
      len = ctx.sampleRate * 4,
      buf = ctx.createBuffer(1, len, ctx.sampleRate),
      data = buf.getChannelData(0);
    // braunes Rauschen (tief, weich), Anfang und Ende passen nahtlos aneinander
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    for (let i = 0; i < 2000; i++) {
      const k = i / 2000;
      data[len - 2000 + i] = data[len - 2000 + i] * (1 - k) + data[i] * k;
    }
    const src = Object.assign(ctx.createBufferSource(), { buffer: buf, loop: true }),
      filter = Object.assign(ctx.createBiquadFilter(), { type: "lowpass" }),
      gain = ctx.createGain(),
      wave = Object.assign(ctx.createOscillator(), { type: "sine" }),
      waveGain = ctx.createGain(),
      waveFilter = ctx.createGain();
    filter.frequency.value = 500;
    gain.gain.value = 0.25;
    wave.frequency.value = 1 / 7; // eine Welle etwa alle 7 Sekunden
    waveGain.gain.value = 0.18;
    waveFilter.gain.value = 350;
    wave.connect(waveGain).connect(gain.gain);
    wave.connect(waveFilter).connect(filter.frequency);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    wave.start();
    sea = { ctx };
  }
  if (!document.hidden) sea.ctx.resume();
}
const seaWake = () => seaWant && sea && !document.hidden && sea.ctx.resume();
addEventListener("pointerdown", seaWake);
addEventListener("keydown", seaWake);
document.addEventListener("visibilitychange", () => {
  if (!sea) return;
  if (document.hidden) sea.ctx.suspend();
  else seaWake();
});
// Farben der Oberfläche passend zum Kopfzeilen-Bild (nur die Grundfarben; der Rest bleibt
// beim normalen Hell oder Dunkel)
const SCENE_VARS = {
  bg: ["--bg", "--area"],
  surface: ["--surface", "--vcard"],
  line: ["--line"],
  ink: ["--ink"],
  mut: ["--mut"],
  acc: ["--b"],
  accInk: ["--on-b"],
  btnBg: ["--btn-bg"],
  btnLine: ["--btn-line"],
  btnInk: ["--btn-ink"],
};
function sceneColors(root, theme) {
  for (const [k, vars] of Object.entries(SCENE_VARS))
    for (const v of vars)
      if (theme) root.style.setProperty(v, theme[k]);
      else root.style.removeProperty(v);
}
function applyDesign(printing) {
  const d = designChoice(),
    dark =
      !printing &&
      (EXT_DESIGN ? ctDark() : d === "dark" || (d === "auto" && darkMQ.matches)),
    s = !printing && seasonMem ? seasonOf() : null,
    bild = s ? saisonBild(s, dark) : null,
    root = document.getElementById("ctgh") || document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  if (s) root.dataset.season = s.season;
  else delete root.dataset.season;
  if (bild) root.dataset.scene = s.station || s.season;
  else delete root.dataset.scene;
  sceneColors(root, bild && bild.theme);
  // Deko nur neu aufbauen, wenn sich Phase, Kerzenzahl oder Hell/Dunkel ändert (nicht beim Drucken)
  const key = s ? [s.season, s.lit, s.station, bild && dark].join() : "";
  if (!printing && key !== decoKey) {
    decoKey = key;
    seasonDeco(s, bild);
  }
  $("design").value = d;
  $("seasonOn").checked = seasonMem;
  $("seaSound").checked = seaMem;
  $("seaSound").disabled = !seasonMem;
  meer(!printing && seaMem && s?.season === "sommer");
}
$("design").onchange = () => {
  designMem = DESIGNS.includes($("design").value) ? $("design").value : "light";
  store(false, "ctg_design", designMem);
  applyDesign();
};
$("seasonOn").onchange = () => {
  seasonMem = $("seasonOn").checked;
  store(false, "ctg_season", seasonMem ? "an" : "aus");
  applyDesign();
};
$("seaSound").onchange = () => {
  seaMem = $("seaSound").checked;
  store(false, "ctg_meer", seaMem ? "an" : "aus");
  applyDesign();
};
darkMQ.addEventListener("change", () => applyDesign());
if (EXT_DESIGN) {
  // Schaltet man in CT um, ändert CT die Klasse am <body>: sofort mitwechseln
  new MutationObserver(() => applyDesign()).observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
  });
  addEventListener("storage", (e) => e.key === "theme" && applyDesign());
}
addEventListener("beforeprint", () => applyDesign(true));
addEventListener("afterprint", () => applyDesign());
setInterval(() => applyDesign(), 3600e3); // Saison und Adventskerzen wechseln mit dem Datum
applyDesign();

// ---- CT-Extension: sofort mit der Anmeldung des Nutzers in CT laden ----
if (CT_MODE === "extension") {
  // In CT sitzt die App in einem eigenen Bereich (#ctgh); dort die Kennzeichnung setzen
  (document.getElementById("ctgh") || document.body).classList.add("extension");
  $("betaNote").classList.remove("hidden"); // Beta-Hinweis im Über-Dialog
  $("extPrivacy").classList.remove("hidden"); // eigener Datenschutz-Text für die Extension
  $("welcome").classList.add("hidden");
  $("modal").classList.add("hidden");
  runLoad($("refresh"), true);
}

// ---- Desktop-App: Auto-Updater (abschaltbar im Über-Dialog) ----
// Die Updates sind signiert; die App installiert nur Versionen mit gültiger Unterschrift.
function updAutoOn() {
  try {
    return localStorage.getItem("ctg_update_auto") !== "aus";
  } catch {
    return true;
  }
}
async function checkUpdate(manual) {
  const set = (t) => ($("updStatus").textContent = t);
  if (manual) set("Suche …");
  let upd;
  try {
    upd = await globalThis.__TAURI__.updater.check();
  } catch (e) {
    if (manual) set("Suche fehlgeschlagen: " + e);
    return;
  }
  if (!upd) {
    if (manual) set("Die App ist aktuell.");
    return;
  }
  if (manual) set("");
  $("updateText").textContent =
    `Version ${upd.version} ist verfügbar (installiert: ${VER_LABEL}). ` +
    "Die App wird dafür kurz beendet und neu gestartet.";
  $("updateDlg").classList.remove("hidden");
  $("updateLater").onclick = () => $("updateDlg").classList.add("hidden");
  $("updateGo").onclick = async () => {
    $("updateGo").disabled = true;
    $("updateText").textContent = "Update wird geladen und installiert …";
    try {
      await upd.downloadAndInstall();
      await globalThis.__TAURI__.process.relaunch();
    } catch (e) {
      $("updateText").textContent = "Update fehlgeschlagen: " + e;
      $("updateGo").disabled = false;
    }
  };
}
if (CT_MODE === "tauri") {
  $("updBox").classList.remove("hidden");
  $("updAuto").checked = updAutoOn();
  $("updAuto").onchange = () => {
    try {
      localStorage.setItem("ctg_update_auto", $("updAuto").checked ? "an" : "aus");
    } catch {
      // ohne Speicher gilt die Einstellung nur bis zum Schließen
    }
  };
  $("updNow").onclick = () => checkUpdate(true);
  if (updAutoOn() && !VER.startsWith("__")) setTimeout(() => checkUpdate(false), 2000);
}
