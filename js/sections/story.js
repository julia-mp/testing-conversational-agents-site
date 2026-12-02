// Chapter 1: the made-up store support bot (copy in i18n `story`).
// mountRuns: the request, the team's reference answer and two different, correct runs.
// mountPairs: each reason an ordinary test fails, paired with the fix it motivated.
// mountSplit: either run split into the checks its test case declares.
import { t } from "../i18n.js";
import { el, tok, mark, avatar, says, seg } from "../ui.js";

export const countWords = s => (s.trim().match(/\S+/g) || []).length;

/** A reply as paragraphs. `marks` [{n, find}] become numbered soft-diff marks;
 *  `hits` [{id, n, find}] become linkable highlights. Located by substring. */
export function renderReply(text, { marks = [], hits = [] } = {}) {
  const frag = document.createDocumentFragment();
  for (const para of text.trim().split(/\n\s*\n/)) {
    const p = el("p");
    const lines = para.split("\n");
    lines.forEach((line, li) => {
      p.append(...pieces(line, marks, hits));
      if (li < lines.length - 1) p.append(el("br"));
    });
    frag.append(p);
  }
  return frag;
}

function pieces(text, marks, hits) {
  const found = [
    ...marks.map(m => ({ i: text.indexOf(m.find), len: m.find.length, node: () => el("span.mk", { dataset: { n: m.n } }, m.find) })),
    ...hits.map(h => ({ i: text.indexOf(h.find), len: h.find.length,
      node: () => el("mark.hit", { dataset: { target: h.id } }, h.find, el("sup", {}, String(h.n))) })),
  ].filter(x => x.i >= 0).sort((a, b) => a.i - b.i);
  const out = [];
  let pos = 0;
  for (const f of found) {
    if (f.i < pos) continue;
    out.push(text.slice(pos, f.i), f.node());
    pos = f.i + f.len;
  }
  out.push(text.slice(pos));
  return out;
}

/** The bot's request bubble and what it knows. */
export function requestBlock() {
  const s = t("story");
  return el("div.story-req", {},
    says("user", el("p.req", {}, el("q", {}, s.request))),
    el("p.policy", {}, el("b", {}, s.policy_t), " ", s.policy));
}

export function mountRuns(host) {
  const s = t("story");
  const ref = el("div.run.run-ref", {},
    el("header", {}, el("span", {}, t("problem.reference_t")), el("small", {}, t("problem.reference_who"))),
    el("p", {}, s.reference));
  const runs = el("div.runs", {}, ref, ...s.runs.map((r, i) => el("div.run.toy", { style: { "--c": "var(--primary)" } },
    el("header", {}, avatar("agent", { small: true }), el("span", {}, t("common.run", { n: i + 1 }))),
    el("p", {}, r))));
  const test = el("div.assert-row", {},
    el("span.assert-label", {}, t("problem.assert_label")),
    ...s.runs.map((_, i) => el("span.assert-cell", {}, tok("fail"), t("common.run", { n: i + 1 }))));
  host.append(requestBlock(), runs, test, el("p.caption", {}, t("problem.runs_caption")),
    el("p.why-differ", { html: t("problem.why_differ") }));
}

export function mountPairs(host) {
  const p = t("problem");
  const arrow = () => el("span.pair-arrow", { "aria-hidden": "true",
    html: '<svg viewBox="0 0 48 30"><path d="M4 10h22V3l18 12-18 12v-7H4z"/></svg>' });
  host.append(...p.pairs.map(pair => el("div.pair-row", {},
    el("div.pair-card.pair-problem", {}, el("p", { html: pair.problem })),
    arrow(),
    el("div.pair-card.pair-fix", {}, el("p", { html: pair.fix })))));
}

export function mountSplit(host) {
  const s = t("story");
  const vars = { budget: s.budget, hard: s.hard };
  const runName = i => t("common.run", { n: i + 1 });
  const checks = s.checks.map((c, i) => ({ ...c, id: `c${i}` }));

  const out = el("div.out", { tabindex: "0", dataset: { target: "*" }, style: { "--c": "var(--rose-deep)" } });
  const who = el("span.who");
  const response = el("article.panel.toy.split-resp", { style: { "--c": "var(--primary)" } },
    el("header", {}, avatar("agent"), el("span.pwho", {}, el("span.ver", {}, s.agent), who)),
    out);

  // pins are numbered per run: a check gets one only if it points at a specific phrase
  const pin = new Map(checks.map(c => [c.id, el("b.pin", { "aria-hidden": "true" })]));
  const groups = Object.keys(s.group).map(g => {
    const items = checks.filter(c => c.group === g);
    const kind = items[0].kind;
    return el("section.sgroup.obj", {},
      el("header", {}, el("h3", {}, s.group[g]),
        el("span", { class: `kind kind-${kind}` }, t(`common.${kind}`)),
        el("span.count", {}, `${items.length}/${items.length}`)),
      el("ul.checklist", {}, ...items.map(c => el("li", { tabindex: "0", dataset: { id: c.id } },
        mark(true), pin.get(c.id),
        el("span", {}, c.label.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m))))));
  });
  const stack = el("div.split-checks", {}, ...groups);

  const findOf = (c, i) => Array.isArray(c.find) ? c.find[i] : c.find;
  const show = i => {
    const text = s.runs[i];
    let n = 0;
    const hits = [];
    for (const c of checks) {
      const f = findOf(c, i), li = stack.querySelector(`li[data-id="${c.id}"]`), b = pin.get(c.id);
      if (f && f !== "*") { hits.push({ id: c.id, n: ++n, find: f }); b.textContent = String(n); b.hidden = false; li.dataset.target = c.id; }
      else { b.hidden = true; li.dataset.target = "*"; }
    }
    out.setAttribute("aria-label", runName(i));
    out.replaceChildren(renderReply(text, { hits }));
    who.textContent = `${runName(i)} · ${t("common.words", { n: countWords(text) })}`;
    for (const m of out.querySelectorAll("mark.hit")) bind(m);
  };

  // a check lights itself and what it looks at (one phrase, or the whole reply);
  // a highlighted phrase lights itself and its check
  const light = node => {
    host.querySelectorAll(".on").forEach(x => x.classList.remove("on"));
    if (!node) return;
    const tg = node.dataset.target;
    node.classList.add("on");
    if (tg === "*") out.classList.add("on");
    else host.querySelectorAll(`[data-target="${CSS.escape(tg)}"]`).forEach(x => x.classList.add("on"));
  };
  function bind(node) {
    node.addEventListener("mouseenter", () => light(node));
    node.addEventListener("focus", () => light(node));
    node.addEventListener("mouseleave", () => light(null));
    node.addEventListener("blur", () => light(null));
  }
  stack.querySelectorAll("li[data-id]").forEach(bind);

  const toggle = seg(t("problem.split_pick"), s.runs.map((_, i) => ({ value: String(i), label: runName(i) })), "0", v => show(+v));
  toggle.classList.add("split-pick");
  host.append(toggle, el("div.split", {}, response, stack));
  show(0);
}
