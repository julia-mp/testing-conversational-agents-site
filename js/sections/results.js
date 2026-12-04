// Chapter 5: the real results (data/results.json, from tools/export_results.py).
// How to read and word them: docs/results-site-adaptation.md. In short: setup first,
// then the answer, then each agent; prompt rows compared only within their own model;
// models never ranked across families; judge-based
// drift always marked exploratory (*). Everything is shown "as run": the check-error
// corrections are explained in the limitations (limits.items).
import { load, isMock } from "../data.js";
import { t } from "../i18n.js";
import { el, $$, mockBadge, seg, countUp, num, usd, reduceMotion } from "../ui.js";

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };
const FAMILIES = [["claude", "Claude"], ["gpt", "GPT"], ["qwen", "Qwen"]];
const NS = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const c of kids.flat()) if (c != null) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
};
const pct = v => `${Math.round(v * 100)}%`;

let M = {};                                         // model id -> {label, family, tier}
const short = id => M[id].label.replace("Claude ", "");
const famName = id => FAMILIES.find(([f]) => f === M[id].family)[1];

export async function mount(host) {
  const r = await load("results");
  M = Object.fromEntries(r.design.models.map(m => [m.id, m]));
  if (isMock(r)) host.append(el("p.mock-banner", {}, mockBadge(), t("common.placeholder_title")));
  // the short answer leads; the set-up, the per-agent cards and the charts are the detail behind it
  host.append(
    answer(r),
    experiment(r),
    eachAgent(r),
    confirmed(r),
    passk(r.passk));
  countUp(host);
  travel(host);
}

/* The first time a track is on screen its "after" dot travels from the "before"
   value (tracks in a closed tab or fold start when they are opened). The end
   state is the plain one: without JS or motion the dots just sit where they are. */
function travel(root) {
  if (reduceMotion() || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(entries => {
    const seen = entries.filter(e => e.isIntersecting).map(e => e.target);
    seen.forEach((tr, i) => {
      io.unobserve(tr);
      tr.style.setProperty("--d", `${i * 0.08}s`);
      requestAnimationFrame(() => tr.classList.remove("wait"));
    });
  }, { threshold: 0.6 });
  $$(".track", root).forEach(tr => { tr.classList.add("wait"); io.observe(tr); });
}

/* ---------- 1. the experiment: model grid + prompt lists ---------- */
function experiment(r) {
  const grid = el("div.mgrid", {}, el("span"), ...FAMILIES.map(([, n]) => el("span.hd", {}, n)));
  for (const tier of ["strong", "small"]) {
    if (tier === "small") grid.append(el("span"), ...FAMILIES.map(() => el("span.down", { "aria-hidden": "true" }, "↓")));
    grid.append(el("span.rh", {}, t(`results.exp.${tier === "strong" ? "stronger" : "smaller"}`)));
    for (const [f] of FAMILIES) grid.append(el("div.mcell", {}, short(r.design.models.find(x => x.family === f && x.tier === tier).id)));
  }
  const modelCard = el("article.exp-card.models", {},
    el("div.intro", {}, el("h4", {}, t("results.exp.model_t")), el("p", { html: t("results.exp.model_p") })),
    el("div.body", {}, grid,
      el("ul.swaps", {}, ...t("results.exp.swaps").map(x => el("li", {}, el("b", {}, "3"), el("span", {}, x))))));

  const lists = AGENTS.map(a => {
    const pv = r.agents[a].prompt_versions;
    return el("div.plist", {},
      el("span.agent-tag", { style: { "--c": COLOR[a] } }, t(`agents.${a}.name`)),
      el("ul", {},
        el("li.orig", {}, t("results.exp.original")),
        ...[...new Set(pv.map(p => p.version))].map(v => {
          const d = pv.find(p => p.version === v).design;
          return el("li", {}, el("span", { html: t(`results.version.${v}`) }),
            el("span.intent", { dataset: { d } }, `${t("results.built_to").toLowerCase()} ${t(`results.design.${d}`)}`));
        })));
  });
  const promptCard = el("article.exp-card.prompts", {},
    el("div.intro", {}, el("h4", {}, t("results.exp.prompt_t")), el("p", {}, t("results.exp.prompt_p")),
      el("div.ran-on", {}, t("results.exp.ran_on"), ...r.design.anchors.map(an => el("span.mcell", {}, short(an))))),
    el("div.body", {}, lists));

  const n = Object.fromEntries(AGENTS.map(a => [a, r.agents[a].n_cases]));
  const runs = AGENTS.reduce((acc, a) => acc + (r.design.models.length + r.agents[a].prompt_versions.length) * n[a] * r.design.runs_per_case, 0);
  const total = (Math.round(runs / 100) * 100).toLocaleString(document.documentElement.lang || "en");
  const nPrompts = AGENTS.reduce((acc, a) => acc + new Set(r.agents[a].prompt_versions.map(p => p.version)).size, 0);
  return el("details.setup", {},
    el("summary", {}, el("span.setup-t", {}, t("results.exp_t")),
      el("span.setup-sum", {}, t("results.exp_summary", { m: r.design.models.length, p: nPrompts, r: r.design.runs_per_case, n: total }))),
    el("p", {}, t("results.lede")),
    el("div.exp", {}, modelCard, promptCard),
    el("p.scale", { html: t("results.exp.scale", { r: r.design.runs_per_case, lc: n.ledgercore, ii: n.incident_investigator, pr: n.prisma, n: total }) }),
  );
}

/* ---------- 2. the short answer ---------- */
function answer(r) {
  const h = r.headline;
  const cards = [
    ["drift", { m: h.length_drift_model_pairs.hits, mo: h.length_drift_model_pairs.of,
      p: h.length_drift_prompt_rows.hits, po: h.length_drift_prompt_rows.of }],
    ["regression", { h: h.designed_regressions_lost_pass_hat_2.hits, o: h.designed_regressions_lost_pass_hat_2.of,
      po: h.pass_rate_significant_prompt_rows.of }],
    ["separation", {}],
  ].map(([k, vars]) => el("article.headline-card", { dataset: { k } },
    el("h4", {}, t(`results.headline.${k}.title`)),
    el("p", { html: t(`results.headline.${k}.body`, vars) })));
  return el("div", { id: "short-answer" },
    el("h3.sub.answer-t", {}, t("results.answer_t")),
    el("div.headlines", {}, cards),
    el("p", { html: t("results.passhat_def") }),
    el("p", {}, t("results.why_not_confirmed")),
    el("p.caption", { html: t("results.sig_note") }),
    takeaways());
}

/* ---------- shared pieces of the result cards ---------- */
const W = 400, X = v => 6 + v * (W - 12);
// pass^2 before -> after. Lines and band are a stretchable SVG; the dots are HTML so
// they stay round at any width.
function dumbbell(a, b, band) {
  const y = 12, dir = band === "difference" ? (b < a ? "down" : "up") : "flat";
  const svg = s("svg", { viewBox: `0 0 ${W} 24`, preserveAspectRatio: "none", "aria-hidden": "true" });
  for (const v of [0, .25, .5, .75, 1]) svg.append(s("line", { class: "grid", x1: X(v), x2: X(v), y1: 0, y2: 24 }));
  svg.append(s("rect", { class: "band", x: X(Math.max(0, a - .09)), y: 2, width: X(Math.min(1, a + .09)) - X(Math.max(0, a - .09)), height: 20, rx: 4 }),
    s("line", { class: "axis", x1: X(0), x2: X(1), y1: y, y2: y }));
  if (Math.abs(X(b) - X(a)) > 10) svg.append(s("line", { class: "shaft", x1: X(a), x2: X(b), y1: y, y2: y, pathLength: 1 }));
  const at = v => `${(X(v) / W) * 100}%`;
  return el("div.track", { role: "img", "aria-label": `pass^2 ${pct(a)} → ${pct(b)}`, dataset: { dir } },
    svg, el("i.dot.from", { style: { left: at(a) } }), el("i.dot.to", { style: { left: at(b), "--a": at(a) } }));
}
function axis() {
  const ax = el("div.ax", { "aria-hidden": "true" });
  for (const v of [0, .25, .5, .75, 1]) ax.append(el("span", { style: { left: `${(X(v) / W) * 100}%` } }, pct(v)));
  return [el("span"), ax];
}
const bandWord = (band, a, b) => t(`results.band.${band === "difference" ? `difference_${b < a ? "down" : "up"}` : band}`);
const numLine = (a, b, band) => el("span.num", {}, el("b", {}, `${pct(a)} → ${pct(b)}`), `: ${bandWord(band, a, b)}`);

function key(which) {
  const [from, to] = t(`results.key_${which}`);
  const dot = cls => el(`i.dot.key.${cls}`, { "aria-hidden": "true" });
  return el("div", {}, el("p.q", {}, t("results.q_works")),
    el("p.qsub.keyline", {}, dot("from"), from, " → ", dot("to"), to));
}

/* one drift measure, with the way it moved */
function phrase(m, dir, wordsA, wordsB) {
  if (m === "length") {
    const d = (wordsB - wordsA) / wordsA;
    return t(`results.${d < 0 ? "shorter" : "longer"}`, { n: Math.abs(Math.round(d * 100)) });
  }
  return t(`results.moved.${m}`)[dir === "up" ? 0 : 1];
}
function driftLine(p, wordsA, wordsB) {
  const items = [...p.drift_confirmed, ...p.drift_exploratory].map(m => phrase(m, p.drift_direction[m], wordsA, wordsB));
  return items.length ? el("span.what", {}, items.join("; ")) : el("span.what.none", {}, t("results.nothing"));
}

/* ---------- 3. each agent, in tabs (same pattern as chapter 3) ---------- */
const hit = (design, outcome) => design === "drift_only"
  ? /drift/.test(outcome) && !outcome.startsWith("regression")
  : outcome.startsWith("regression");

function promptCard(v, rows) {
  const design = rows[0].design;
  const ok = rows.map(p => hit(design, p.outcome));
  const said = ok.every(Boolean) ? t("results.said.both") : !ok.some(Boolean) ? t("results.said.none")
    : t("results.said.one", { a: short(rows[ok.indexOf(true)].anchor), b: short(rows[ok.indexOf(false)].anchor) });
  const db = el("div.db"), dl = el("div.dl");
  for (const p of rows) {
    db.append(el("span.who", {}, short(p.anchor)), dumbbell(p.baseline.pass_hat_2, p.variant.pass_hat_2, p.gap_band),
      numLine(p.baseline.pass_hat_2, p.variant.pass_hat_2, p.gap_band));
    dl.append(el("span.who", {}, short(p.anchor)), driftLine(p, p.baseline.words_mean, p.variant.words_mean));
  }
  db.append(...axis());

  let tools = null;
  if (rows[0].baseline.tool_calls_mean != null) {
    const calls = p => {
      const a = p.baseline.tool_calls_mean, b = p.variant.tool_calls_mean, d = Math.round((b - a) / a * 100);
      return el("span.what", {}, el("b", {}, `${num(a)} → ${num(b)}`), ` (${t(`results.${d < 0 ? "fewer" : "more"}`, { n: Math.abs(d) })})`);
    };
    tools = el("div.extra", {}, el("p.q3", {}, t("results.tool_calls")),
      el("div.dl", {}, ...rows.flatMap(p => [el("span.who", {}, short(p.anchor)), calls(p)])));
  }

  return el("article.vcard", {},
    el("h5", { html: t(`results.version.${v}`) }),
    el("div", {},
      el("p.built", {}, `${t("results.built_to")} `, el("b", {}, t(`results.design.${design}`)), `: ${t(`results.aim.${v}`)}`),
      el("p.said", {}, said)),
    el("div", {}, key("prompt"), db),
    el("div", {}, el("p.q", {}, t("results.q_changed")), dl, tools));
}

function modelCard(a, d) {
  const pairs = d.model_pairs.filter(p => p.kind === "same_family");
  const db = el("div.db.pairs2"), dl = el("div.dl"), cost = el("div.dl");
  for (const p of pairs) {
    const A = d.models.find(m => m.id === p.a), B = d.models.find(m => m.id === p.b);
    db.append(el("span.who", {}, el("span", {}, short(p.a)), el("span", {}, `→ ${short(p.b)}`)),
      dumbbell(A.pass_hat_2, B.pass_hat_2, p.gap_band), numLine(A.pass_hat_2, B.pass_hat_2, p.gap_band));
    dl.append(el("span.who", {}, famName(p.a)), driftLine(p, A.words_mean, B.words_mean));
    const ca = A.cost_usd_total, cb = B.cost_usd_total;
    cost.append(el("span.who", {}, famName(p.a)), ca == null || cb == null
      ? el("span.what.none", {}, t("results.cost_na"))
      : el("span.what", {}, el("b", {}, `${usd(ca)} → ${usd(cb)}`),
          ` (${ca >= cb ? t("results.cheaper", { x: Math.round(ca / cb) }) : t("results.pricier", { x: Math.round(cb / ca) })})`));
  }
  db.append(...axis());
  return el("article.vcard.wide", {},
    el("h5", {}, t(`results.model_take.${a}`)),
    el("div.halves", {},
      el("div", {}, key("model"), db),
      el("div", {}, el("p.q", {}, t("results.q_changed")), dl,
        el("div.extra", {}, el("p.q3", {}, t("results.cost_t", { n: d.n_cases })), cost))));
}

function eachAgent(r) {
  // one toggle for every panel, so switching agents keeps the kind of change
  let view = "prompts";
  const views = [];
  const setView = v => { view = v; views.forEach(f => f()); };
  const panels = AGENTS.map(a => {
    const d = r.agents[a], pv = d.prompt_versions;
    const cards = [...new Set(pv.map(p => p.version))]
      .map(v => promptCard(v, r.design.anchors.map(an => pv.find(p => p.version === v && p.anchor === an))));
    const prompts = el("div.view", {},
      el("p.plede", {}, t("results.prompts_sub")),
      el("div.vcards", {}, cards));
    const models = el("div.view", {},
      el("p.plede", {}, t("results.models_sub")),
      modelCard(a, d));
    const toggle = seg(t("results.view_label"), [
      { value: "prompts", label: t("results.prompts_h") }, { value: "models", label: t("results.models_h") }], view, setView);
    toggle.classList.add("view-pick");
    views.push(() => {
      prompts.hidden = view !== "prompts"; models.hidden = view !== "models";
      for (const b of toggle.children) b.setAttribute("aria-pressed", String(b.dataset.v === view));
    });
    return el("article.agent.res-panel.toy", { role: "tabpanel", id: `rs-${a}`, "aria-labelledby": `rs-tab-${a}`,
      dataset: { agent: a }, style: { "--c": COLOR[a] } },
      el("p.take", {}, t(`results.takeaway.${a}`)),
      toggle, prompts, models);
  });
  setView(view);
  const tabs = AGENTS.map((a, i) => el("button.ag-tab", {
    type: "button", role: "tab", id: `rs-tab-${a}`, "aria-controls": `rs-${a}`, style: { "--c": COLOR[a] },
    onclick: () => select(i), onkeydown: e => keys(e, i) }, t(`agents.${a}.name`)));
  function select(i, focus = false) {
    tabs.forEach((b, j) => { b.setAttribute("aria-selected", String(i === j)); b.tabIndex = i === j ? 0 : -1; panels[j].hidden = i !== j; });
    if (focus) tabs[i].focus();
  }
  function keys(e, i) {
    const n = tabs.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    select(to, true);
  }
  select(0);
  return el("div", {},
    el("h3.sub", {}, t("results.each_t")),
    el("p", { html: t("results.each_lede") }),
    el("p.caption.res-legend", {}, t("results.legend")),
    el("div.agents.res-tabs", {}, el("div.ag-tabs", { role: "tablist", "aria-label": t("results.tabs_label") }, ...tabs), ...panels));
}

/* ---------- 4. the one confirmed difference + all model numbers ---------- */
// (A "model vs prompt changes" distance order used to sit here. Removed: most model
// pairs have no original to be distant from. data/results.json still exports it.)
function confirmed(r) {
  const which = r.headline.pass_rate_significant_model_pairs.which[0];
  return el("div", {},
    el("p.confirmed", {}, t("results.confirmed_one", { a: M[which.a].label, b: M[which.b].label, p: num(which.p_holm, 3) })),
    el("details.table-toggle", {}, el("summary", {}, t("results.table_toggle")),
      el("p.caption", {}, t("results.no_rank")), ...AGENTS.map(a => modelTable(a, r.agents[a]))));
}

function modelTable(agent, d) {
  const tools = d.models.some(m => m.tool_calls_mean != null);
  const cols = ["col_model", "col_pass", "col_hat2", "col_hat3", "col_at3", "col_words", ...(tools ? ["col_tools"] : []), "col_cost"];
  return el("div.table-wrap", {}, el("table.data", {},
    el("caption", {}, t(`agents.${agent}.name`)),
    el("thead", {}, el("tr", {}, ...cols.map(c => el("th", { scope: "col" }, t(`results.${c}`))))),
    el("tbody", {}, ...d.models.map(m => el("tr", {},
      el("th", { scope: "row" }, m.label),
      el("td", {}, pct(m.pass_rate)), el("td", {}, pct(m.pass_hat_2)), el("td", {}, pct(m.pass_hat_3)), el("td", {}, pct(m.pass_at_3)),
      el("td", {}, String(Math.round(m.words_mean))),
      tools ? el("td", {}, num(m.tool_calls_mean)) : null,
      el("td", {}, m.cost_usd_total == null ? t("results.na") : usd(m.cost_usd_total)))))));
}

/* ---------- 5. pass@k vs pass^k ---------- */
const comb = (n, k) => { if (k < 0 || k > n) return 0; let v = 1; for (let i = 1; i <= k; i++) v = v * (n - k + i) / i; return v; };
const passAt = (n, c, k) => 1 - comb(n - c, k) / comb(n, k);        // Chen et al.
const passHat = (n, c, k) => comb(c, k) / comb(n, k);               // all k pass
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

function passk(d) {
  const n = d.n;
  const series = d.configs.map((c, i) => ({
    ...c, shape: i ? "square" : "circle",
    at: Array.from({ length: n }, (_, k) => mean(c.cells.map(cc => passAt(n, cc, k + 1)))),
    hat: Array.from({ length: n }, (_, k) => mean(c.cells.map(cc => passHat(n, cc, k + 1)))),
  }));
  const sol = series.find(c => c.id === "gpt6_sol") || series[0];
  const qwen = series.find(c => c.id !== sol.id) || series[1];
  return el("details.deeper", { id: "capable" },
    el("summary", {}, el("span.deeper-k", {}, t("results.deeper")), el("span.setup-t", {}, t("results.passk_t"))),
    el("p", { html: t("results.passk_def") }),
    el("p", {}, t("results.passk_lede")),
    el("div.passk", {},
      el("div.kcharts", {}, panel("at"), panel("hat")),
      el("p.note", {}, t("results.passk_story", { q: qwen.label, s: sol.label })),
      el("p.note", {}, t("results.passk_caveat")),
      el("p.caption", {}, t("results.passk_note"))));

  function panel(kind) {
    const title = t(`results.passk_${kind}`);
    const W = 440, H = 220, L = 44, R = 135, T = 12, B = 26;
    const lo = 0.6;
    const x = k => L + ((k - 1) / (n - 1)) * (W - L - R), y = v => T + (1 - (v - lo) / (1 - lo)) * (H - T - B);
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "kchart", role: "img",
      "aria-label": `${title}: ${series.map(c => `${c.label} ${c[kind].map((v, i) => `k=${i + 1} ${pct(v)}`).join(", ")}`).join("; ")}` });
    for (const v of [0.6, 0.7, 0.8, 0.9, 1]) svg.append(s("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }),
      s("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end" }, pct(v)));
    for (let k = 1; k <= n; k++) svg.append(s("line", { class: k === 2 ? "kline" : "grid", x1: x(k), x2: x(k), y1: T, y2: H - B }),
      s("text", { x: x(k), y: H - 8, "text-anchor": "middle" }, `k=${k}`));
    const ends = series.map(c => ({ c, y: y(c[kind][n - 1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
    for (const c of series) {
      svg.append(s("polyline", { class: `line ${kind === "hat" ? "hat" : ""}`, points: c[kind].map((v, i) => `${x(i + 1)},${y(v)}`).join(" ") }));
      c[kind].forEach((v, i) => svg.append(marker(c.shape, x(i + 1), y(v), `${c.label}, k=${i + 1}: ${pct(v)}`)));
      svg.append(s("text", { x: W - R + 8, y: ends.find(e => e.c === c).y + 4 }, `${c.label} ${pct(c[kind][n - 1])}`));
    }
    return el("div", {}, el("p.rank-head", {}, title), svg);
  }
}

function marker(shape, cx, cy, label) {
  const m = shape === "square"
    ? s("rect", { x: cx - 5, y: cy - 5, width: 10, height: 10 })
    : s("circle", { cx, cy, r: 5.5 });
  m.append(s("title", {}, label));
  return m;
}

/* ---------- the takeaways, one line each, inside the short answer ---------- */
function takeaways() {
  return el("div.takeaways", {},
    el("h4", {}, t("results.lessons_t")),
    el("ul", {}, ...t("results.lessons").map(l => el("li", {},
      el("b", {}, l.h), ` ${l.p}`, l.href ? [" ", el("a", { href: l.href }, `${l.see} →`)] : null))));
}
