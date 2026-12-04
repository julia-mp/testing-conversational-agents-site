// Chapter 3: "the oracle". Every evaluator is a tile in one box, grouped the
// way the thesis groups them (rules for any text / tools / code, then the LLM
// judges). Picking a tile opens its details: below the box on wide screens,
// right under the tile on phones. "See all as a list" shows every evaluator at
// once, for readers who want the reference view.
import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, tok, mark } from "../ui.js";

const FAMILIES = {
  text: ["RequiredFactsEvaluator", "TextRuleEvaluator", "LengthEvaluator", "FormatEvaluator"],
  tools: ["ToolCallEvaluator"],
  code: ["CodeEvaluator", "StaticCheckEvaluator", "PreservationEvaluator"],
};
const JUDGES = [["checkeval", "CheckEvalJudge", checkevalDemo], ["mcq", "MCQJudge", mcqDemo], ["pairwise", "PairwiseJudge", pairwiseDemo]];
const NARROW = "(max-width: 700px)";

export async function mount(host) {
  const data = await load("evaluators");
  const byId = Object.fromEntries(data.evaluators.map(e => [e.id, e]));

  // one flat list of items, each knowing its group
  const items = [];
  for (const [fam, ids] of Object.entries(FAMILIES)) for (const id of ids) {
    const e = byId[id] || {}, c = t(`ev.${id}`);
    items.push({ id, fam, name: c.name, short: c.short, what: c.what, eg: c.eg, yaml: c.yaml, fail: !!e.gates, warn: !!e.warns });
  }
  for (const [key, id, demo] of JUDGES) {
    const e = byId[id] || {}, c = t(`evaluators.judge.${key}`);
    items.push({ id, fam: "judges", judge: true, name: c.name, short: c.short, what: c.what, note: c.note, yaml: c.yaml,
      fail: !!e.gates, warn: !!e.warns, demo });
  }

  // the box of tiles
  // each tile is addressable (#ev-<EvaluatorId>), so the agents' "Checked by" chips can link to it
  const tiles = items.map((it, i) => el("button.tile", { id: `ev-${it.id}`, type: "button", "aria-pressed": "false", onclick: () => show(i) },
    it.judge ? el("span.jpill", {}, t("evaluators.judge_pill")) : null,
    el("b", {}, it.name), el("small", {}, it.short)));
  const groups = [...new Set(items.map(it => it.fam))].map(fam => el("div.ogroup", {},
    el("p", {}, t(`evaluators.fam.${fam}`)),
    fam === "judges" ? el("p.ogroup-note", { html: t("evaluators.judges_note") }) : null,
    el("div.tiles", {}, ...items.map((it, i) => it.fam === fam ? tiles[i] : null).filter(Boolean))));
  const oracle = el("div.oracle", { role: "group", "aria-label": t("evaluators.oracle_t") },
    el("p.otitle", {}, t("evaluators.oracle_t")), ...groups);

  const detail = el("section.ev-detail", { "aria-live": "polite" });
  let current = 0;
  function show(i) {
    current = i;
    tiles.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    detail.replaceChildren(...describe(items[i], "h3"));
    place();
  }
  // wide screens: details under the box; phones: right under the tapped tile
  const mq = matchMedia(NARROW);
  function place() {
    if (mq.matches) tiles[current].after(detail);
    else oracle.after(detail);
  }
  mq.addEventListener?.("change", place);

  // the reference view: every evaluator, one after another
  const list = el("div.ev-ref", { id: "ev-ref", hidden: true },
    ...[...new Set(items.map(it => it.fam))].map(fam => el("section.ev-ref-group", {},
      el("h3.ev-ref-fam", {}, t(`evaluators.fam.${fam}`)),
      ...items.filter(it => it.fam === fam).map(it => el("article.ev-ref-item", {}, ...describe(it, "h4", false))))));
  const toggle = el("button.ev-all", { type: "button", "aria-expanded": "false", "aria-controls": "ev-ref",
    onclick: () => {
      const open = list.hidden;
      list.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = t(open ? "evaluators.hide_all" : "evaluators.view_all");
    } }, t("evaluators.view_all"));

  host.append(oracle, detail, el("p.ev-all-row", {}, toggle), list);
  const fromHash = () => {
    const i = items.findIndex(it => `#ev-${it.id}` === location.hash);
    if (i >= 0) {
      show(i); tiles[i].focus({ preventScroll: true });
      // a short ring, so the eye finds the tile the link landed on
      tiles[i].classList.remove("arrive"); void tiles[i].offsetWidth; tiles[i].classList.add("arrive");
    }
    return i >= 0;
  };
  addEventListener("hashchange", fromHash);
  // arriving with a tile's link: the tiles didn't exist when the browser looked for the anchor
  if (fromHash()) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "center" }));
  else show(0);
}

/** Name, what it can do to a run, what it checks, an example or a demo. */
function describe(it, h, withDemo = true) {
  const can = it.note
    ? [el("span.can.no", {}, it.note)]
    : [el(`span.can${it.fail ? "" : ".no"}`, {}, it.fail ? tok("fail", { label: false }) : null, t(`evaluators.${it.fail ? "can_fail" : "cant_fail"}`)),
       el(`span.can${it.warn ? "" : ".no"}`, {}, it.warn ? tok("warn", { label: false }) : null, t(`evaluators.${it.warn ? "can_warn" : "cant_warn"}`))];
  return [
    el("header", {}, el(h, {}, it.name), ...can),
    el("p", { html: it.what }),
    it.yaml ? el("p.yaml-note", {}, t("evaluators.yaml_note")) : null,
    it.yaml ? el("pre.code.ev-yaml", { html: highlight(it.yaml) }) : null,
    it.eg ? el("p.eg", { html: it.eg }) : null,
    it.yaml && it.judge ? el("p.eg", {}, t("evaluators.judge_ids")) : null,
    withDemo && it.demo ? it.demo() : null,
  ].filter(Boolean);
}

/** Minimal YAML colouring: keys, quoted strings, trailing comments. */
function highlight(src) {
  const esc = x => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return src.split("\n").map(line => {
    const c = line.match(/^(.*?)(\s{2,}#.*)$/);
    let code = c ? c[1] : line;
    const comment = c ? `<span class="cm">${esc(c[2])}</span>` : "";
    // strings first, so the key rule never sees the markup the string rule adds
    code = esc(code)
      .replace(/(["'])(.*?)\1/g, m => `<span class="str">${m}</span>`)
      .replace(/^(\s*(?:-\s+)?)(\w+)(:)/, (m, a, k, colon) => `${a}<span class="kw">${k}</span>${colon}`);
    return code + comment;
  }).join("\n");
}

function checkevalDemo() {
  const j = t("evaluators.judge.checkeval");
  return el("div.jdemo", {}, ...j.rows.map(r => el("div.jrow", {}, mark(r.s), el("span.q", {}, r.q), el("b.a", {}, r.a))));
}

function mcqDemo() {
  const j = t("evaluators.judge.mcq");
  return el("div.jdemo", {},
    el("p.q", {}, j.q),
    el("ol.rungs", {}, ...j.rungs.map((r, i) => el("li", {
      class: [i < j.min ? "below" : "", i === j.pick ? "pick" : ""].join(" ").trim() || null }, r))),
    el("p.rung-key", {},
      el("span", {}, el("i.k-below", { "aria-hidden": "true" }), j.min_label, ": ", j.rungs[j.min]),
      el("span", {}, el("i.k-pick", { "aria-hidden": "true" }), j.pick_label, ": ", j.rungs[j.pick])));
}

function pairwiseDemo() {
  const j = t("evaluators.judge.pairwise");
  return el("div.jdemo", {},
    el("p.q", {}, j.q),
    el("div.jrow", {}, el("span.q", {}, j.order1), el("b.a", {}, j.answer)),
    el("div.jrow", {}, el("span.q", {}, j.order2), el("b.a", {}, j.answer)),
    el("p.jresult", {}, j.result));
}
