import { loadStrings, applyStrings, t } from "./i18n.js";
import { loadFailed, $, el, tok, avatar, supPass } from "./ui.js";

const SECTIONS = [
  ["runs-app", () => import("./sections/story.js"), "mountRuns"],
  ["pairs", () => import("./sections/story.js"), "mountPairs"],
  ["split-app", () => import("./sections/story.js"), "mountSplit"],
  ["compare-app", () => import("./sections/compare.js")],
  ["evaluators-app", () => import("./sections/evaluators.js")],
  ["agents-app", () => import("./sections/agents.js")],
  ["calib-flow", () => import("./sections/calibflow.js")],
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

async function boot() {
  await loadStrings();
  document.title = t("meta.title");
  applyStrings();
  setupTheme();
  // hero: the store bot's request and the verdict on three versions of it (chapter 2 has the detail)
  $("#hero-verdicts").append(
    el("p.hv-label", {}, t("intro.versions_label")),
    el("p.hv-req", {}, avatar("user", { small: true }), el("q", {}, t("story.request"))),
    el("ul.hv-rows", {}, ...t("intro.rows").map(r => el("li", {},
      el("a", { href: "#compare" }, tok(r.s, { label: false }),
        el("span.hv-name", {}, r.name), el("span.hv-verdict", {}, t(`status_meaning.${r.s}`)))))));
  const map = $("#map");
  const ids = ["problem", "compare", "agents", "evaluators", "results"];
  t("map").forEach((label, i) => map.append(el("li", {}, el("a", { href: `#${ids[i]}` }, el("span.ch", {}, String(i + 1)), label))));
  // the "error" note in chapter 3 carries the status it describes
  $("#error-note")?.prepend(tok("error", { label: false }));
  // limitations: the questions a sceptical reader would ask, each linked to the chapter it weakens
  $("#limits-list").append(...t("limits.items").map(x => el("div", {},
    el("h3", {}, x.q), el("p", {}, x.p),
    el("a.where", { href: x.href }, el("span.ch", { "aria-hidden": "true" }, String(x.ch)),
      t(`nav.${["problem", "compare", "agents", "evaluators", "results"][x.ch - 1]}`)))));
  document.querySelectorAll("a[data-todo]").forEach(a => {
    const s = document.createElement("small"); s.textContent = t("limits.todo"); a.append(s);
  });

  // pass^k as a superscript, now and in whatever the sections render later
  const main = $("#main");
  supPass(main);
  new MutationObserver(recs => recs.forEach(r => r.addedNodes.forEach(n => {
    if (n.nodeType === 1) supPass(n); else if (n.nodeType === 3 && n.parentElement) supPass(n.parentElement);
  }))).observe(main, { childList: true, subtree: true });

  // every section mounts on its own: one failing never blocks the others
  for (const [id, loader, fn = "mount"] of SECTIONS) {
    const host = document.getElementById(id);
    if (!host) continue;
    loader().then(m => m[fn](host)).catch(err => loadFailed(host, err));
  }
}

boot();
