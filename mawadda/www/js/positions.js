// Pure logic for the position library and the random picker. No DOM access,
// so it can be unit-tested in Node.

const AR_STRIP = /[\u064B-\u065F\u0670\u0640]/g; // diacritics + tatweel

export function normalize(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(AR_STRIP, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim();
}

export function loc(obj, lang) {
  if (!obj) return "";
  return obj[lang] || obj.en || "";
}

export function defaultState() {
  return {
    favorites: [],
    hidden: [],
    overrides: { positions: {}, categories: {} },
    filters: { cats: null, videoOnly: false, favOnly: false },
  };
}

export function categoryEnabled(cat, state) {
  const o = state.overrides?.categories?.[cat.id];
  return o && typeof o.enabled === "boolean" ? o.enabled : cat.enabled !== false;
}

export function effectiveCategories(manifest, state, lang) {
  return manifest.categories.map((c) => ({
    id: c.id,
    name: (state.overrides?.categories?.[c.id]?.name?.[lang]) || loc(c.name, lang),
    enabled: categoryEnabled(c, state),
  }));
}

export function effectivePositions(manifest, state, lang) {
  const cats = new Map(manifest.categories.map((c) => [c.id, c]));
  const fav = new Set(state.favorites);
  const hid = new Set(state.hidden);
  return manifest.positions.map((p) => {
    const o = state.overrides?.positions?.[p.id] || {};
    const cat = cats.get(p.category);
    const catOn = cat ? categoryEnabled(cat, state) : true;
    return {
      id: p.id,
      category: p.category,
      name: o.name?.[lang] || loc(p.name, lang),
      searchText: normalize(`${p.name.en} ${p.name.ar} ${o.name?.en ?? ""} ${o.name?.ar ?? ""}`),
      image: p.image,
      video: p.video,
      rotated: !!p.rotated,
      fav: fav.has(p.id),
      hidden: hid.has(p.id),
      enabled: catOn && o.enabled !== false,
    };
  });
}

// opts: { cats: string[]|null, videoOnly, favOnly, query, hidden: 'exclude'|'only'|'include', enabledOnly }
export function filterPositions(list, opts = {}) {
  const { cats = null, videoOnly = false, favOnly = false, query = "", hidden = "exclude", enabledOnly = true } = opts;
  const q = normalize(query);
  const catSet = cats ? new Set(cats) : null;
  return list.filter((p) => {
    if (enabledOnly && !p.enabled) return false;
    if (catSet && !catSet.has(p.category)) return false;
    if (videoOnly && !p.video) return false;
    if (favOnly && !p.fav) return false;
    if (hidden === "exclude" && p.hidden) return false;
    if (hidden === "only" && !p.hidden) return false;
    if (q && !p.searchText.includes(q)) return false;
    return true;
  });
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newBag() {
  return { queue: [], last: null };
}

// Shuffle-bag draw: every position in the pool is shown once before any repeats,
// and the first draw of a new round never equals the last draw of the previous one.
export function drawFromBag(bag, pool, rng = Math.random) {
  if (!pool.length) { bag.queue = []; return null; }
  const ids = new Set(pool.map((p) => p.id));
  bag.queue = bag.queue.filter((id) => ids.has(id));
  if (bag.queue.length === 0) {
    bag.queue = shuffle(pool.map((p) => p.id), rng);
    if (bag.queue.length > 1 && bag.queue[0] === bag.last) {
      const k = bag.queue.length - 1;
      [bag.queue[0], bag.queue[k]] = [bag.queue[k], bag.queue[0]];
    }
  }
  const id = bag.queue.shift();
  bag.last = id;
  return pool.find((p) => p.id === id) || null;
}

export function toggleIn(arr, id) {
  return arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];
}
