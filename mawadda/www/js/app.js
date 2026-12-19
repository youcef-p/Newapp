import { setLang, getLang, dir, t } from "./i18n.js";
import { loadSettings, saveSettings, loadState, saveState } from "./store.js";
import {
  effectivePositions, effectiveCategories, filterPositions,
  newBag, drawFromBag, toggleIn, shuffle,
} from "./positions.js";

const VERSION = "0.1.0";
const $app = document.getElementById("app");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const App = {
  manifest: null, settings: null, state: null,
  view: "picker",
  overlay: null, // {type:'detail', id, ids} | {type:'filters'}
  P: { currentId: null, history: [], bag: newBag(), spinning: false, revealed: false, pop: false },
  lib: { cat: "all", query: "" },
  D: { mode: "video", revealed: false },
};

/* ---------- derived data ---------- */
const lang = () => getLang();
const positions = () => effectivePositions(App.manifest, App.state, lang());
const categories = () => effectiveCategories(App.manifest, App.state, lang());
const enabledCats = () => categories().filter((c) => c.enabled);
const catName = (id) => categories().find((c) => c.id === id)?.name ?? "";
const persist = () => saveState(App.state);

function pool() {
  const f = App.state.filters;
  return filterPositions(positions(), { cats: f.cats, videoOnly: f.videoOnly, favOnly: f.favOnly, hidden: "exclude" });
}

/* ---------- shared pieces ---------- */
function mediaHTML(p, { ctx, revealed, mode = "video", id = "" }) {
  const blurred = App.settings.blur && !revealed;
  const useVideo = p.video && mode === "video";
  const inner = useVideo
    ? `<video src="${esc(p.video)}" poster="${esc(p.image)}" muted loop playsinline autoplay preload="auto"></video>`
    : `<img src="${esc(p.image)}" alt="">`;
  return `<div ${id ? `id="${id}"` : ""} class="media ${blurred ? "blurred" : ""} ${ctx === "picker" && App.P.pop ? "pop" : ""}" data-action="reveal" data-ctx="${ctx}">${inner}${blurred ? `<div class="veil">${t("media.reveal")}</div>` : ""}</div>`;
}

function toast(msg) {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast"; el.textContent = msg; document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

/* ---------- views ---------- */
function viewPicker() {
  const all = positions();
  const cur = all.find((p) => p.id === App.P.currentId && p.enabled && !p.hidden);
  const n = pool().length;
  const stage = cur
    ? mediaHTML(cur, { ctx: "picker", revealed: App.P.revealed, id: "stage" })
    : `<div id="stage" class="media empty">${n ? t("picker.empty") : t("picker.poolEmpty")}</div>`;
  const info = cur ? `
    <div class="pickname"><h2>${esc(cur.name)}</h2>
      <button class="iconbtn" data-action="fav" data-id="${cur.id}" aria-label="${t(cur.fav ? "common.unfavorite" : "common.favorite")}">${cur.fav ? "♥" : "♡"}</button></div>
    <div class="meta"><span class="chip accent">${esc(catName(cur.category))}</span>${cur.rotated ? `<span class="chip">${t("media.rotated")}</span>` : ""}</div>` : "";
  return `${stage}${info}
    <div class="actions">
      <button class="btn primary" data-action="spin" ${n ? "" : "disabled"}>${cur ? t("picker.spinAgain") : t("picker.spin")}</button>
      <div class="row">
        <button class="btn ghost" data-action="back" ${App.P.history.length ? "" : "disabled"}>${t("picker.back")}</button>
        <button class="btn ghost" data-action="hide-current" ${cur ? "" : "disabled"}>${t("picker.hide")}</button>
        <button class="btn ghost" data-action="filters">${t("picker.filters")}</button>
      </div>
    </div>
    <p class="hint">${t("picker.pool", { n })}</p>`;
}

function normalizeLibCat() {
  const c = App.lib.cat;
  if (!["all", "fav", "hidden"].includes(c) && !enabledCats().some((x) => x.id === c)) App.lib.cat = "all";
}
function libraryItems() {
  normalizeLibCat();
  const { cat, query } = App.lib;
  const isCat = !["all", "fav", "hidden"].includes(cat);
  return filterPositions(positions(), {
    cats: isCat ? [cat] : null, favOnly: cat === "fav",
    hidden: cat === "hidden" ? "only" : "exclude", query,
  });
}
function libraryListHTML() {
  const items = libraryItems();
  if (!items.length) return `<p class="empty-note">${t("library.none")}</p>`;
  return `<div class="grid">${items.map((p) => `
    <button class="tile" data-action="open" data-id="${p.id}">
      <div class="media ${App.settings.blur ? "blurred" : ""}"><img loading="lazy" src="${esc(p.image)}" alt=""></div>
      <div class="cap"><span>${esc(p.name)}</span>${p.fav ? `<span class="fav">♥</span>` : ""}</div>
    </button>`).join("")}</div>`;
}
function viewLibrary() {
  normalizeLibCat();
  const chip = (id, label) => `<button class="chip ${App.lib.cat === id ? "on" : ""}" data-action="lib-cat" data-cat="${id}">${esc(label)}</button>`;
  return `<input class="search" id="search" type="search" placeholder="${t("library.search")}" value="${esc(App.lib.query)}" autocomplete="off">
    <div class="chips">${chip("all", t("common.all"))}${chip("fav", "♥ " + t("common.favorites"))}${chip("hidden", t("common.hidden"))}
      ${enabledCats().map((c) => chip(c.id, c.name)).join("")}</div>
    <div id="libList">${libraryListHTML()}</div>`;
}

function viewSettings() {
  const sw = (on, action, extra = "") => `<button class="switch ${on ? "on" : ""}" role="switch" aria-checked="${on}" data-action="${action}" ${extra}></button>`;
  return `<h2 style="margin:8px 0 4px">${t("settings.title")}</h2>
    <div class="section"><h3>${t("settings.language")}</h3>
      <div class="row-between" style="justify-content:flex-start">
        <div class="seg"><button class="${lang() === "en" ? "on" : ""}" data-action="lang" data-lang="en">English</button>
        <button class="${lang() === "ar" ? "on" : ""}" data-action="lang" data-lang="ar">العربية</button></div></div></div>
    <div class="section"><div class="row-between"><div>${t("settings.blur")}<small>${t("settings.blurHint")}</small></div>${sw(App.settings.blur, "toggle-blur")}</div></div>
    <div class="section"><h3>${t("settings.categories")}</h3><p class="hint" style="text-align:start;margin:0 0 4px">${t("settings.categoriesHint")}</p>
      ${categories().map((c) => `<div class="row-between"><span>${esc(c.name)}</span>${sw(c.enabled, "toggle-cat", `data-id="${c.id}"`)}</div>`).join("")}</div>
    <div class="section"><h3>${t("settings.data")}</h3>
      <button class="btn ghost danger" data-action="clear-prefs" style="width:100%">${t("settings.clearPrefs")}</button></div>
    <div class="section"><h3>${t("settings.about")}</h3><p class="hint" style="text-align:start">${t("settings.offline")}</p>
      <p class="hint" style="text-align:start">${t("settings.version", { v: VERSION })}</p></div>`;
}

/* ---------- overlays ---------- */
function overlayHTML() {
  const o = App.overlay;
  if (!o) return "";
  if (o.type === "detail") {
    const p = positions().find((x) => x.id === o.id);
    if (!p) return "";
    const i = o.ids.indexOf(o.id), many = o.ids.length > 1;
    const mode = p.video ? App.D.mode : "image";
    return `<div class="overlay" data-action="overlay-bg"><div class="sheet" role="dialog">
      <div class="sheethead"><span class="chip accent">${esc(catName(p.category))}</span>
        <button class="iconbtn" data-action="close" aria-label="${t("common.close")}">✕</button></div>
      ${mediaHTML(p, { ctx: "detail", revealed: App.D.revealed, mode })}
      <div class="pickname"><h2>${esc(p.name)}</h2>
        <button class="iconbtn" data-action="fav" data-id="${p.id}" aria-label="${t(p.fav ? "common.unfavorite" : "common.favorite")}">${p.fav ? "♥" : "♡"}</button></div>
      <div class="meta">${p.rotated ? `<span class="chip">${t("media.rotated")}</span>` : ""}
        ${p.video ? `<div class="seg"><button class="${mode === "video" ? "on" : ""}" data-action="d-mode" data-mode="video">${t("media.animation")}</button>
          <button class="${mode === "image" ? "on" : ""}" data-action="d-mode" data-mode="image">${t("media.image")}</button></div>` : ""}</div>
      <div class="actions"><div class="row">
        ${many ? `<button class="btn ghost" data-action="d-prev" ${i > 0 ? "" : "disabled"}><span class="flip">‹</span> ${t("common.prev")}</button>` : ""}
        ${many ? `<button class="btn ghost" data-action="d-next" ${i < o.ids.length - 1 ? "" : "disabled"}>${t("common.next")} <span class="flip">›</span></button>` : ""}</div>
        <button class="btn ghost ${p.hidden ? "" : "danger"}" data-action="d-hide" data-id="${p.id}">${p.hidden ? t("common.restore") : t("picker.hide")}</button></div>
    </div></div>`;
  }
  if (o.type === "filters") {
    const f = App.state.filters, cats = enabledCats();
    const on = (id) => f.cats === null || f.cats.includes(id);
    return `<div class="overlay" data-action="overlay-bg"><div class="sheet" role="dialog">
      <div class="sheethead"><h3 style="margin:0">${t("filters.title")}</h3><button class="iconbtn" data-action="close" aria-label="${t("common.close")}">✕</button></div>
      <div class="row-between"><span>${t("filters.videoOnly")}</span><button class="switch ${f.videoOnly ? "on" : ""}" role="switch" data-action="f-video"></button></div>
      <div class="row-between"><span>${t("filters.favOnly")}</span><button class="switch ${f.favOnly ? "on" : ""}" role="switch" data-action="f-fav"></button></div>
      <div class="section"><h3>${t("filters.categories")}</h3>
        <div class="chips" style="flex-wrap:wrap;overflow:visible">${cats.map((c) => `<button class="chip ${on(c.id) ? "on" : ""}" data-action="f-cat" data-id="${c.id}">${esc(c.name)}</button>`).join("")}</div>
        <div class="row" style="display:flex;gap:10px;margin-top:8px"><button class="btn ghost" style="flex:1" data-action="f-all">${t("filters.selectAll")}</button>
          <button class="btn ghost" style="flex:1" data-action="f-none">${t("filters.clear")}</button></div></div>
      <div class="actions"><button class="btn primary" data-action="close">${t("common.done")} · ${t("picker.pool", { n: pool().length })}</button></div>
    </div></div>`;
  }
  return "";
}

/* ---------- shell / render ---------- */
function render() {
  document.documentElement.lang = lang();
  document.documentElement.dir = dir();
  document.title = t("app.name");
  const prevScroll = $app.querySelector(".main")?.scrollTop ?? 0;
  const body = App.view === "picker" ? viewPicker() : App.view === "library" ? viewLibrary() : viewSettings();
  const nav = (v, ico, key) => `<button class="${App.view === v ? "on" : ""}" data-action="nav" data-view="${v}"><span class="ico">${ico}</span>${t(key)}</button>`;
  $app.innerHTML = `<div class="shell">
    <div class="topbar"><div><div class="brand">${t("app.name")}</div><div class="tagline">${t("app.tagline")}</div></div></div>
    <div class="main">${body}</div></div>
    <nav class="nav">${nav("picker", "🎲", "nav.picker")}${nav("library", "📖", "nav.library")}${nav("settings", "⚙️", "nav.settings")}</nav>
    ${overlayHTML()}`;
  const main = $app.querySelector(".main");
  if (main) main.scrollTop = prevScroll;
  App.P.pop = false;
  $app.querySelectorAll("video").forEach((v) => { v.muted = true; v.play().catch(() => {}); });
}

/* ---------- overlay history (Android back button closes sheets) ---------- */
function openOverlay(o) { App.overlay = o; history.pushState({ ov: 1 }, ""); render(); }
function closeOverlay() {
  if (!App.overlay) return;
  if (history.state && history.state.ov) history.back();
  else { App.overlay = null; render(); }
}
window.addEventListener("popstate", () => { if (App.overlay) { App.overlay = null; render(); } });

/* ---------- picker actions ---------- */
async function spin() {
  const P = App.P;
  if (P.spinning) return;
  const p = pool();
  if (!p.length) { render(); return; }
  const chosen = drawFromBag(P.bag, p);
  P.spinning = true;
  const stage = document.getElementById("stage");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (stage && !reduce && p.length > 1) {
    stage.classList.remove("empty");
    stage.classList.toggle("blurred", App.settings.blur && !App.P.revealed);
    const frames = shuffle(p.filter((x) => x.id !== chosen.id)).slice(0, 8);
    stage.dataset.action = "";
    for (const f of frames) { stage.innerHTML = `<img src="${esc(f.image)}" alt="">`; await sleep(85); }
  }
  if (P.currentId) P.history = [...P.history, P.currentId].slice(-50);
  P.currentId = chosen.id; P.spinning = false; P.pop = true;
  render();
}
function back() {
  const P = App.P;
  const id = P.history[P.history.length - 1];
  if (!id) return;
  P.history = P.history.slice(0, -1); P.currentId = id; render();
}
function setFav(id) { App.state.favorites = toggleIn(App.state.favorites, id); persist(); render(); }
function setHidden(id, hide) {
  const has = App.state.hidden.includes(id);
  if (hide && !has) App.state.hidden = [...App.state.hidden, id];
  if (!hide && has) App.state.hidden = App.state.hidden.filter((x) => x !== id);
  persist();
}

/* ---------- event handling ---------- */
function toggleReveal(el) {
  const ctx = el.dataset.ctx;
  const next = el.classList.contains("blurred");
  if (ctx === "picker") App.P.revealed = next; else App.D.revealed = next;
  if (!App.settings.blur) return;
  el.classList.toggle("blurred", !next);
  const veil = el.querySelector(".veil");
  if (next) veil?.remove();
  else if (!veil) el.insertAdjacentHTML("beforeend", `<div class="veil">${t("media.reveal")}</div>`);
}

const actions = {
  nav: (el) => { App.view = el.dataset.view; render(); },
  lang: (el) => { setLang(el.dataset.lang); App.settings.lang = lang(); saveSettings(App.settings); render(); },
  "toggle-blur": () => { App.settings.blur = !App.settings.blur; saveSettings(App.settings); render(); },
  "toggle-cat": (el) => {
    const id = el.dataset.id, cur = categories().find((c) => c.id === id);
    const o = App.state.overrides.categories; o[id] = { ...(o[id] || {}), enabled: !cur.enabled };
    persist(); render();
  },
  "clear-prefs": () => {
    if (!confirm(t("settings.clearConfirm"))) return;
    App.state.favorites = []; App.state.hidden = []; persist(); render(); toast(t("settings.cleared"));
  },
  spin: () => spin(),
  back: () => back(),
  "hide-current": () => {
    const id = App.P.currentId; if (!id) return;
    setHidden(id, true); App.P.currentId = null; toast(t("picker.hidden")); render(); spin();
  },
  fav: (el) => setFav(el.dataset.id),
  filters: () => openOverlay({ type: "filters" }),
  close: () => closeOverlay(),
  "overlay-bg": () => {},
  reveal: (el) => toggleReveal(el),
  "lib-cat": (el) => { App.lib.cat = el.dataset.cat; render(); },
  open: (el) => { App.D = { mode: "video", revealed: false }; openOverlay({ type: "detail", id: el.dataset.id, ids: libraryItems().map((p) => p.id) }); },
  "d-mode": (el) => { App.D.mode = el.dataset.mode; render(); },
  "d-prev": () => stepDetail(-1),
  "d-next": () => stepDetail(1),
  "d-hide": (el) => { const id = el.dataset.id; setHidden(id, !App.state.hidden.includes(id)); render(); },
  "f-video": () => { App.state.filters.videoOnly = !App.state.filters.videoOnly; persist(); render(); },
  "f-fav": () => { App.state.filters.favOnly = !App.state.filters.favOnly; persist(); render(); },
  "f-cat": (el) => {
    const all = enabledCats().map((c) => c.id), f = App.state.filters;
    const cur = f.cats === null ? all : f.cats.filter((id) => all.includes(id));
    const next = toggleIn(cur, el.dataset.id);
    f.cats = next.length === all.length ? null : next; persist(); render();
  },
  "f-all": () => { App.state.filters.cats = null; persist(); render(); },
  "f-none": () => { App.state.filters.cats = []; persist(); render(); },
};
function stepDetail(delta) {
  const o = App.overlay, i = o.ids.indexOf(o.id) + delta;
  if (i < 0 || i >= o.ids.length) return;
  o.id = o.ids[i]; App.D.revealed = false; render();
}

$app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || !el.dataset.action) return;
  if (el.dataset.action === "overlay-bg") { if (e.target === el) closeOverlay(); return; }
  actions[el.dataset.action]?.(el, e);
});
$app.addEventListener("input", (e) => {
  if (e.target.id !== "search") return;
  App.lib.query = e.target.value;
  document.getElementById("libList").innerHTML = libraryListHTML();
});

/* ---------- boot ---------- */
async function boot() {
  App.settings = loadSettings(navigator.language);
  setLang(App.settings.lang);
  App.state = loadState();
  try {
    const res = await fetch("data/positions.json");
    if (!res.ok) throw new Error(res.status);
    App.manifest = await res.json();
  } catch {
    document.documentElement.dir = dir();
    $app.innerHTML = `<div class="center">${t("error.load")}</div>`;
    return;
  }
  render();
}
boot();
export { App }; // exposed for tests
