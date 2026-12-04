import { t } from "./i18n.js";

export const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** el("div.a.b", {attrs}, ...children). Strings become text nodes (safe for data). */
export function el(tag, attrs = {}, ...children) {
  const [name, ...classes] = tag.split(".");
  const node = document.createElement(name || "div");
  if (classes.length) node.className = classes.join(" ");
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "html") node.innerHTML = v;            // authored copy only
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (k === "style" && typeof v === "object") {
      for (const [prop, val] of Object.entries(v)) {
        if (prop.startsWith("--")) node.style.setProperty(prop, val); else node.style[prop] = val;
      }
    }
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

/* Status shapes, drawn on a 24-unit grid: the shape sits at 0-22 so its hard
   shadow (the same shape, offset 2) fits inside. The glyph comes from CSS. */
const SHAPE = {
  pass: '<circle cx="11" cy="11" r="10"/>',
  fail: '<rect x="1" y="1" width="20" height="20" rx="3.5"/>',
  warn: '<path d="M11 1.5 21 19.5H1z"/>',
  error: '<circle cx="11" cy="11" r="10"/>',
};
function shape(node, status) {
  const d = SHAPE[status];
  if (d) node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="tshadow" transform="translate(2 2)">${d}</g><g class="tshape">${d}</g></svg>`;
  return node;
}

/** Status token: shape + colour, with a text alternative. */
export function tok(status, { label = true } = {}) {
  return shape(el("i.tok", { "data-s": status, role: label ? "img" : null,
    "aria-label": label ? t("common.status_label", { s: t(`common.${status}`) }) : null,
    "aria-hidden": label ? null : "true" }), status);
}

/** Small ✓ / ✗ / ⚠ mark for one check or warning line. */
export function mark(kind) {
  const s = kind === true ? "pass" : kind === false ? "fail" : kind;
  const label = s === "pass" ? t("common.check_pass") : s === "fail" ? t("common.check_fail") : t("common.warning");
  return shape(el("i.tok.tok-sm", { "data-s": s, role: "img", "aria-label": label }), s);
}

/** Who is speaking: "user" (the request) or "agent" (a response).
 *  The robot takes the agent colour from --c (falls back to primary). */
const ICONS = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21c0-4.2 3.4-6.8 7.5-6.8s7.5 2.6 7.5 6.8"/>',
  agent: '<rect x="4" y="8" width="16" height="12" rx="3.5"/><path d="M12 8V4.6M1.8 12.5v4M22.2 12.5v4"/><circle cx="12" cy="3.4" r="1.3"/><circle cx="9" cy="14" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="14" r="1.5" fill="currentColor" stroke="none"/>',
};
export function avatar(kind, { small = false } = {}) {
  const node = el(`span.avatar.avatar-${kind}${small ? ".avatar-sm" : ""}`, { role: "img", "aria-label": t(`common.who_${kind}`) });
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[kind]}</svg>`;
  return node;
}
/** An avatar beside a block: says("user", box) */
export const says = (kind, ...content) => el(`div.says.says-${kind}`, {}, avatar(kind), el("div.said", {}, ...content));

export function mockBadge(text = t("common.placeholder")) {
  return el("span.badge.badge-mock", { title: t("common.placeholder_title") }, text);
}
export function exploratoryBadge() {
  return el("span.badge.badge-explo", {}, t("common.exploratory"));
}

/** Segmented toggle. options: [{value, label}] ; onChange(value). */
export function seg(label, options, value, onChange) {
  const wrap = el("div.seg", { role: "group", "aria-label": label });
  for (const o of options) {
    wrap.append(el("button", { type: "button", "aria-pressed": String(o.value === value), dataset: { v: o.value },
      onclick: () => {
        for (const b of wrap.children) b.setAttribute("aria-pressed", String(b === wrapBtn(o.value)));
        onChange(o.value);
      } }, o.label));
  }
  const wrapBtn = v => [...wrap.children].find(b => b.dataset.v === v);
  return wrap;
}

/** Run fns in sequence with a delay (0 when reduced motion). Returns cancel(). */
export function sequence(steps, delay = 380) {
  const d = reduceMotion() ? 0 : delay;
  const timers = steps.map((fn, i) => setTimeout(fn, d * (i + 1)));
  return () => timers.forEach(clearTimeout);
}

export const fmtPct = v => `${Math.round(v * 100)}%`;
const LANG = () => document.documentElement.lang || "en";
export const nf = n => new Intl.NumberFormat(LANG()).format(n);
/** A number with a fixed count of decimals, in the page's language (0.5 / 0,5). */
export const num = (n, d = 1) => new Intl.NumberFormat(LANG(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
/** US dollars, in the page's language ($1.23 / US$ 1,23). */
export const usd = n => new Intl.NumberFormat(LANG(), { style: "currency", currency: "USD" }).format(n);

/** Fold statuses with the framework's precedence. */
export function foldStatus({ failed, errored, warned }) {
  return failed ? "fail" : errored ? "error" : warned ? "warn" : "pass";
}

/** Error box shown when a section's data can't load. */
export function loadFailed(container, err) {
  console.error(err);
  container.append(el("p.load-error", {}, t("common.load_error")));
}

/** Write "pass^k" / "pass^2" with a real superscript, in every text node under
 *  root (skips code, SVG and form fields). The copy keeps the plain "pass^k"
 *  so it stays easy to edit and translate. */
const PK = /pass\^(\w)/g;
export function supPass(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.data.includes("pass^") && !n.parentElement.closest("code,pre,svg,textarea,.pk")
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  });
  const hits = [];
  while (walker.nextNode()) hits.push(walker.currentNode);
  for (const n of hits) {
    const frag = document.createDocumentFragment();
    let last = 0;
    n.data.replace(PK, (m, k, i) => {
      frag.append(n.data.slice(last, i), el("span.pk", {}, "pass", el("sup", {}, k)));
      last = i + m.length;
    });
    frag.append(n.data.slice(last));
    n.replaceWith(frag);
  }
}

/** Numbers in big type (<strong> in headline cards and the run count) count up
 *  from zero the first time they scroll into view. Text stays correct without JS
 *  or motion: only the digits change while it runs, and it ends on the original. */
export function countUp(root) {
  if (reduceMotion() || !("IntersectionObserver" in window)) return;
  const nodes = $$(".headline-card strong, .scale strong", root).filter(n => /\d/.test(n.textContent));
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    run(e.target);
  }), { threshold: 0.6 });
  nodes.forEach(n => io.observe(n));
  function run(node) {
    const final = node.textContent;
    // only the first number moves ("25 of 27": the 27 is the total, it stays put);
    // thousands may be grouped with "," (en) or "." (pt): "1,110" / "1.110"
    const NUM = /\d+(?:[.,\u00a0\u202f]\d{3})*(?!\d)/;
    const target = +final.match(NUM)[0].replace(/\D/g, "");
    const t0 = performance.now(), dur = 900;
    const frame = now => {
      const k = Math.min(1, (now - t0) / dur), ease = 1 - (1 - k) ** 3;
      node.textContent = k < 1 ? final.replace(NUM, nf(Math.round(target * ease))) : final;
      if (k < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
