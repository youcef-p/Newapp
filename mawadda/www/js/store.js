// Small persistence layer. Uses localStorage when available, falls back to memory.
import { defaultState } from "./positions.js";

const NS = "mawadda.";
const mem = new Map();

function backend() {
  try {
    const k = NS + "__t";
    globalThis.localStorage.setItem(k, "1");
    globalThis.localStorage.removeItem(k);
    return globalThis.localStorage;
  } catch { return null; }
}
const ls = backend();

export function read(key, fallback) {
  try {
    const raw = ls ? ls.getItem(NS + key) : mem.get(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

export function write(key, value) {
  const raw = JSON.stringify(value);
  try { ls ? ls.setItem(NS + key, raw) : mem.set(key, raw); } catch { mem.set(key, raw); }
}

export function defaultSettings() {
  return { lang: null, blur: true };
}

export function loadSettings(deviceLang = "en") {
  const s = { ...defaultSettings(), ...read("settings", {}) };
  if (!s.lang) s.lang = String(deviceLang).toLowerCase().startsWith("ar") ? "ar" : "en";
  return s;
}
export const saveSettings = (s) => write("settings", s);

export function loadState() {
  const d = defaultState();
  const s = read("state", {});
  return {
    favorites: Array.isArray(s.favorites) ? s.favorites : d.favorites,
    hidden: Array.isArray(s.hidden) ? s.hidden : d.hidden,
    overrides: {
      positions: s.overrides?.positions || {},
      categories: s.overrides?.categories || {},
    },
    filters: { ...d.filters, ...(s.filters || {}) },
  };
}
export const saveState = (s) => write("state", s);
