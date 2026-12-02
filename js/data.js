// The ONE place data is loaded. Every section asks for a file by name;
// swapping mock files for real exports never touches section code.
// See data/README.md for the files and their provenance headers.
const cache = new Map();

export function load(name) {
  if (!cache.has(name)) {
    const url = new URL(`../data/${name}.json`, import.meta.url);
    cache.set(name, fetch(url).then(r => {
      if (!r.ok) throw new Error(`${name}.json: HTTP ${r.status}`);
      return r.json();
    }));
  }
  return cache.get(name);
}

/** True when a file (or one item in it) is placeholder data. */
export const isMock = obj => !!(obj && obj._mock);
