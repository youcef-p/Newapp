import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  normalize, defaultState, effectivePositions, effectiveCategories, filterPositions,
  shuffle, newBag, drawFromBag, toggleIn,
} from "../www/js/positions.js";
import { STRINGS, t } from "../www/js/i18n.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "www");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "data", "positions.json"), "utf8"));

// seeded RNG for deterministic tests
function rng(seed = 1) { return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296); }

test("manifest: ids unique, every asset file exists, names in both languages", () => {
  const ids = new Set();
  for (const p of manifest.positions) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
    ids.add(p.id);
    assert.ok(fs.existsSync(path.join(root, p.image)), `missing image ${p.image}`);
    if (p.video) assert.ok(fs.existsSync(path.join(root, p.video)), `missing video ${p.video}`);
    assert.ok(p.name.en && p.name.ar, `missing name for ${p.id}`);
    assert.ok(manifest.categories.some((c) => c.id === p.category), `unknown category for ${p.id}`);
  }
  assert.equal(manifest.positions.length, 202);
  assert.equal(manifest.positions.filter((p) => p.video).length, 80);
});

test("manifest: Arabic names contain Arabic script (except the 180° marker)", () => {
  for (const p of manifest.positions) assert.match(p.name.ar, /[\u0600-\u06FF]/, p.id);
  for (const c of manifest.categories) assert.match(c.name.ar, /[\u0600-\u06FF]/, c.id);
});

test("i18n: en and ar have identical keys and no empty values", () => {
  const en = Object.keys(STRINGS.en).sort(), ar = Object.keys(STRINGS.ar).sort();
  assert.deepEqual(ar, en);
  for (const l of ["en", "ar"]) for (const [k, v] of Object.entries(STRINGS[l])) assert.ok(v.trim(), `${l}.${k} empty`);
});

test("i18n: placeholders are preserved in both languages", () => {
  for (const k of Object.keys(STRINGS.en)) {
    const a = (STRINGS.en[k].match(/\{\w+\}/g) || []).sort(), b = (STRINGS.ar[k].match(/\{\w+\}/g) || []).sort();
    assert.deepEqual(b, a, k);
  }
  assert.equal(t("picker.pool", { n: 5 }, "en"), "5 in the pool");
  assert.match(t("picker.pool", { n: 5 }, "ar"), /5/);
});

test("normalize: Arabic search ignores diacritics, alef forms and ta marbuta", () => {
  assert.equal(normalize("الفَراشَة"), normalize("الفراشه"));
  assert.equal(normalize("الأمازونية"), normalize("الامازونية"));
});

test("default state: In a Car is off by default, everything else on", () => {
  const cats = effectiveCategories(manifest, defaultState(), "en");
  assert.deepEqual(cats.filter((c) => !c.enabled).map((c) => c.id), ["car"]);
  const list = effectivePositions(manifest, defaultState(), "en");
  assert.equal(filterPositions(list).length, 202 - manifest.positions.filter((p) => p.category === "car").length);
});

test("filters: category, video, favorites, hidden, search (EN and AR)", () => {
  const st = defaultState();
  st.favorites = ["amazon--amazon"]; st.hidden = ["bull--bull"];
  const list = effectivePositions(manifest, st, "en");
  assert.deepEqual(filterPositions(list, { favOnly: true }).map((p) => p.id), ["amazon--amazon"]);
  assert.ok(!filterPositions(list).some((p) => p.id === "bull--bull"));
  assert.deepEqual(filterPositions(list, { hidden: "only" }).map((p) => p.id), ["bull--bull"]);
  assert.ok(filterPositions(list, { videoOnly: true }).every((p) => p.video));
  assert.ok(filterPositions(list, { cats: ["lotus"] }).every((p) => p.category === "lotus"));
  assert.ok(filterPositions(list, { query: "butterfly" }).length === 10);
  assert.ok(filterPositions(list, { query: "الفراشة" }).length === 10);
  assert.equal(filterPositions(list, { query: "zzzz" }).length, 0);
});

test("overrides: admin-style rename and per-position disable are respected", () => {
  const st = defaultState();
  st.overrides.positions["amazon--amazon"] = { enabled: false, name: { en: "Custom" } };
  st.overrides.categories["car"] = { enabled: true };
  const list = effectivePositions(manifest, st, "en");
  assert.equal(list.find((p) => p.id === "amazon--amazon").enabled, false);
  assert.equal(list.find((p) => p.id === "amazon--amazon").name, "Custom");
  assert.ok(filterPositions(list, { cats: ["car"] }).length === 12);
});

test("shuffle bag: every item appears exactly once per round, no immediate repeat across rounds", () => {
  const list = effectivePositions(manifest, defaultState(), "en");
  const pool = filterPositions(list, { cats: ["lotus"] });
  const r = rng(7), bag = newBag();
  let prev = null;
  for (let round = 0; round < 5; round++) {
    const seen = [];
    for (let i = 0; i < pool.length; i++) { const p = drawFromBag(bag, pool, r); seen.push(p.id); }
    assert.equal(new Set(seen).size, pool.length, "round has duplicates");
    if (prev) assert.notEqual(seen[0], prev, "repeat across round boundary");
    prev = seen[seen.length - 1];
  }
});

test("shuffle bag: pool changes mid-round never return an out-of-pool item", () => {
  const list = effectivePositions(manifest, defaultState(), "en");
  const all = filterPositions(list), lotus = filterPositions(list, { cats: ["lotus"] });
  const bag = newBag(), r = rng(3);
  drawFromBag(bag, all, r);
  for (let i = 0; i < 20; i++) assert.equal(drawFromBag(bag, lotus, r).category, "lotus");
  assert.equal(drawFromBag(bag, [], r), null);
});

test("shuffle bag: single-item pool keeps returning that item", () => {
  const list = effectivePositions(manifest, defaultState(), "en");
  const one = [list[0]], bag = newBag();
  for (let i = 0; i < 4; i++) assert.equal(drawFromBag(bag, one).id, list[0].id);
});

test("shuffle is a permutation; toggleIn works", () => {
  const a = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(shuffle(a, rng(9)).sort(), a);
  assert.deepEqual(toggleIn(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggleIn(["a", "b"], "a"), ["b"]);
});
