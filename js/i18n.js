// t("hero.title", {n: 3}) -> copy from the active language file.
// The language is <html lang>; the file is js/i18n/<lang>.js (falls back to en).
let STR = {};

export async function loadStrings() {
  const lang = (document.documentElement.lang || "en").slice(0, 2);
  try { STR = (await import(`./i18n/${lang}.js`)).default; }
  catch { STR = (await import("./i18n/en.js")).default; }
  return STR;
}

export function t(key, vars = {}) {
  let v = key.split(".").reduce((o, k) => (o == null ? o : o[k]), STR);
  if (v == null) { console.warn("missing string", key); return key; }
  if (typeof v !== "string") return v;
  return v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

/** Fill every [data-t] (as text) and [data-t-html] (as authored HTML) in root. */
export function applyStrings(root = document) {
  root.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
  root.querySelectorAll("[data-t-html]").forEach(el => { el.innerHTML = t(el.dataset.tHtml); });
  root.querySelectorAll("[data-t-aria]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.tAria)); });
}
