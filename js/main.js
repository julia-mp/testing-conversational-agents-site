import { loadStrings, applyStrings, t } from "./i18n.js";
import { loadFailed, $, $$, el, tok, avatar, supPass, reduceMotion } from "./ui.js";
import { renderReply } from "./sections/story.js";

const SECTIONS = [
  ["runs-app", () => import("./sections/story.js"), "mountRuns"],
  ["pairs", () => import("./sections/story.js"), "mountPairs"],
  ["split-app", () => import("./sections/story.js"), "mountSplit"],
  ["compare-app", () => import("./sections/compare.js")],
  ["evaluators-app", () => import("./sections/evaluators.js")],
  ["agents-app", () => import("./sections/agents.js")],
  ["calib-how", () => import("./sections/calibflow.js")],
  ["agree-app", () => import("./sections/agree.js")],
  ["judges-app", () => import("./sections/judges.js")],
  ["results-app", () => import("./sections/results.js")],
];

function setupTheme() {
  const btn = $("#theme-btn"), root = document.documentElement;
  const order = ["system", "light", "dark"];
  const current = () => root.dataset.theme || "system";
  // sun = light, moon = dark, screen = follow the system
  const ICON = {
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
    dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    system: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16v4"/>',
  };
  const ico = btn.querySelector(".theme-ico");
  const label = () => {
    const m = current();
    ico.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[m]}</svg>`;
    btn.setAttribute("aria-label", t("nav.theme_label", { mode: t(`nav.theme_${m}`) }));
    btn.title = t(`nav.theme_${m}`);
  };
  btn.addEventListener("click", () => {
    const next = order[(order.indexOf(current()) + 1) % order.length];
    if (next === "system") delete root.dataset.theme; else root.dataset.theme = next;
    try { next === "system" ? localStorage.removeItem("theme") : localStorage.setItem("theme", next); } catch {}
    label();
  });
  label();
}

// the button names the other language; it saves the choice and reloads, since
// every section renders its copy once
function setupLang() {
  const a = $("#lang-btn"), other = t("nav.lang_other");
  a.href = `?lang=${other}`;
  a.hreflang = a.lang = other === "pt" ? "pt-BR" : "en";
  a.addEventListener("click", e => {
    e.preventDefault();
    try { localStorage.setItem("lang", other); } catch {}
    const u = new URL(location.href);
    u.searchParams.delete("lang");
    // a URL that only differs by its #hash (or not at all) would just scroll, not reload
    if (u.pathname + u.search === location.pathname + location.search) location.reload();
    else location.replace(u.href);
  });
}

// the top bar drops the site name, then the section links, when they don't fit
// (labels differ in length between languages, so a fixed breakpoint can't do it)
function fitTopbar() {
  const bar = $(".topbar"), nav = bar.querySelector("nav");
  const fit = () => {
    bar.classList.remove("no-brand", "no-nav");
    if (nav.scrollWidth > nav.clientWidth + 1) bar.classList.add("no-brand");
    if (nav.scrollWidth > nav.clientWidth + 1) bar.classList.add("no-nav");
  };
  new ResizeObserver(fit).observe(bar);
  document.fonts?.ready.then(fit);
}

async function boot() {
  await loadStrings();
  document.title = t("meta.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("meta.description"));
  applyStrings();
  setupLang();
  fitTopbar();
  setupTheme();
  hero();
  const map = $("#map");
  const ids = ["problem", "compare", "agents", "evaluators", "results"];
  t("map").forEach((label, i) => map.append(el("li", {}, el("a", { href: `#${ids[i]}` }, el("span.ch", {}, String(i + 1)), label))));
  // the "error" note in chapter 3 carries the status it describes
  $("#error-note")?.prepend(tok("error", { label: false }));
  // limitations: the questions a sceptical reader would ask, each linked to the chapter it weakens;
  // the minor ones become one line under the list
  const limits = t("limits.items");
  $("#limits-list").append(...limits.filter(x => !x.minor).map(x => el("div", {},
    el("h3", {}, x.q), el("p", {}, x.p),
    el("a.where", { href: x.href }, el("span.ch", { "aria-hidden": "true" }, String(x.ch)),
      t(`nav.${["problem", "compare", "agents", "evaluators", "results"][x.ch - 1]}`)))));
  $("#limits-list").after(el("p.caption.limits-minor", {}, ...limits.filter(x => x.minor).flatMap(x => [el("b", {}, x.q), " ", x.p, " "])));
  document.querySelectorAll("a[data-todo]").forEach(a => {
    const s = document.createElement("small"); s.textContent = t("limits.todo"); a.append(s);
  });

  // pass^k as a superscript, now and in whatever the sections render later
  const main = $("#main");
  supPass(main);
  new MutationObserver(recs => recs.forEach(r => r.addedNodes.forEach(n => {
    if (n.nodeType === 1) supPass(n); else if (n.nodeType === 3 && n.parentElement) supPass(n.parentElement);
  }))).observe(main, { childList: true, subtree: true });

  const openTo = readingAids();

  // every section mounts on its own: one failing never blocks the others
  const mounts = SECTIONS.map(([id, loader, fn = "mount"]) => {
    const host = document.getElementById(id);
    return host && loader().then(m => m[fn](host)).catch(err => loadFailed(host, err));
  });
  // a link from outside to something inside a closed <details> (e.g. #capable):
  // the target only exists once its section has mounted, so open it then
  await Promise.allSettled(mounts);
  const id = location.hash.slice(1), target = id && document.getElementById(id);
  if (target && openTo(id)) target.scrollIntoView();
}

/* Hero: the request and what happened to three versions of it. Each row opens
   that version's reply in place (chapter 2 has the detail). */
function hero() {
  const s = t("story");
  const text = { pass: s.reference, fail: s.versions.regression.text, warn: s.versions.drift.text };
  const rows = t("intro.rows").map((r, i) => {
    const id = `hv-open-${i}`;
    const reply = el("div.hv-reply", { id, hidden: true },
      el("div.hv-text", {}, avatar("agent", { small: true }), el("div", {}, renderReply(text[r.s]))),
      el("p.hv-why", {}, t(`compare.verdict.${r.s}`), " ", el("a", { href: "#compare" }, t("intro.see_more"))));
    const btn = el("button.hv-row", { type: "button", "aria-expanded": "false", "aria-controls": id,
      onclick: () => {
        const open = btn.getAttribute("aria-expanded") !== "true";
        $$(".hv-row").forEach(b => { b.setAttribute("aria-expanded", "false"); $(`#${b.getAttribute("aria-controls")}`).hidden = true; });
        btn.setAttribute("aria-expanded", String(open));
        reply.hidden = !open;
      } },
      tok(r.s, { label: false }), el("span.hv-name", {}, r.name), el("span.hv-verdict", {}, r.verdict ?? t(`status_meaning.${r.s}`)),
      el("span.hv-chev", { "aria-hidden": "true" }));
    return el("li", {}, btn, reply);
  });
  $("#hero-verdicts").append(
    el("p.hv-label", {}, t("intro.versions_label")),
    el("p.hv-req", {}, avatar("user", { small: true }), el("q", {}, s.request)),
    el("ul.hv-rows", {}, ...rows),
    el("p.hv-hint", {}, t("intro.hint")));
}

/* Reading aids: a progress bar under the top bar, the current chapter marked in
   the nav, and links into a closed <details> open it. */
function readingAids() {
  const bar = el("span.progress", { "aria-hidden": "true" });
  $(".topbar").append(bar);
  let ticking = false;
  const update = () => {
    const h = document.documentElement;
    bar.style.transform = `scaleX(${Math.min(1, h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight))})`;
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();

  const links = new Map($$(".topbar nav a").map(a => [a.getAttribute("href").slice(1), a]));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach(a => a.removeAttribute("aria-current"));
        links.get(e.target.id)?.setAttribute("aria-current", "location");
      }
    }, { rootMargin: "-40% 0px -55% 0px" });
    $$("main > section[id]").forEach(sec => io.observe(sec));
  }

  // opens every closed <details> around (or at) the target; true if any was closed
  const openTo = id => {
    const target = id && document.getElementById(id);
    if (!target) return false;
    let opened = false;
    const open = d => { if (!d.open) { d.open = true; opened = true; } };
    for (let d = target.closest("details"); d; d = d.parentElement.closest("details")) open(d);
    if (target.tagName === "DETAILS") open(target);
    return opened;
  };
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href").slice(1), target = id && document.getElementById(id);
    if (!target || !(target.closest("details:not([open])") || (target.tagName === "DETAILS" && !target.open))) return;
    e.preventDefault();
    openTo(id);
    target.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth" });
    history.pushState(null, "", `#${id}`);
  });
  addEventListener("hashchange", () => openTo(location.hash.slice(1)));
  return openTo;
}

boot();
