// Chapter 1: the made-up store support bot (copy in i18n `story`).
// mountRuns: the request, the team's reference answer, and one run at a time
//   ("Run it again" writes a new wording; the exact-match test fails every one).
// mountPairs: each reason an ordinary test fails, paired with the fix it motivated.
// mountSplit: the current run split into the checks its test case declares.
import { t } from "../i18n.js";
import { el, tok, mark, avatar, says, reduceMotion } from "../ui.js";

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

/* Which run is on screen, shared by the runs above and the checks below:
   "Run it again" in either place moves both. */
const runBus = new EventTarget();
let current = 0;
const nRuns = () => t("story.runs").length;
function setRun(i) {
  current = i;
  runBus.dispatchEvent(new CustomEvent("run", { detail: i }));
}
const advance = () => setRun(current + 1 < nRuns() ? current + 1 : 0);
function againButton() {
  const b = el("button.btn.primary.again", { type: "button", onclick: advance });
  const label = () => { b.textContent = current + 1 < nRuns() ? t("problem.run_again") : t("problem.start_over"); };
  runBus.addEventListener("run", label);
  label();
  return b;
}

/** Writes text into node one word at a time; returns cancel(). Instant under reduced motion. */
function stream(node, text, done) {
  const words = text.split(/(\s+)/);
  if (reduceMotion()) { node.textContent = text; done?.(); return () => {}; }
  // aria-busy: screen readers wait for the whole reply instead of reading each chunk
  node.textContent = "";
  node.setAttribute("aria-busy", "true");
  node.classList.add("streaming");
  let i = 0;
  const id = setInterval(() => {
    node.textContent += words.slice(i, i + 2).join("");
    i += 2;
    if (i >= words.length) finish();
  }, 32);
  let over = false;
  function finish() {
    if (over) return;
    over = true;
    clearInterval(id); node.textContent = text; node.classList.remove("streaming");
    node.removeAttribute("aria-busy"); done?.();
  }
  return finish;
}

export function mountRuns(host) {
  const s = t("story");
  const ref = el("div.run.run-ref", {},
    el("header", {}, el("span", {}, t("problem.reference_t")), el("small", {}, t("problem.reference_who"))),
    el("p", {}, s.reference));
  const runName = el("span"), body = el("p", { "aria-live": "polite" });
  const live = el("div.run.toy.run-live", { style: { "--c": "var(--primary)" } },
    el("header", {}, avatar("agent", { small: true }), runName), body);
  const cells = el("span.assert-cells");
  const test = el("div.assert-row", {}, el("span.assert-label", {}, t("problem.assert_label")), cells);

  let stop = () => {};
  const show = i => {
    stop();
    runName.textContent = t("common.run", { n: i + 1 });
    if (i === 0) cells.replaceChildren();
    const cell = () => cells.append(el("span.assert-cell.pop", {}, tok("fail"), t("common.run", { n: i + 1 })));
    if (i === 0 && !cells.dataset.started) { cells.dataset.started = "1"; body.textContent = s.runs[0]; cell(); return; }
    stop = stream(body, s.runs[i], cell);
  };
  runBus.addEventListener("run", e => show(e.detail));
  show(0);

  host.append(requestBlock(), el("div.runs.runs-two", {}, ref, live),
    el("div.again-row", {}, againButton(), test),
    el("p.why-differ", { html: t("problem.why_differ") }));
}

/* An ordinary test next to what can be done, one row per reason: the ordinary
   test as a plain outlined card, the fixes as an object card, rows lined up. */
export function mountPairs(host) {
  const p = t("problem");
  const line = (status, ...content) => el("li", {}, tok(status, { label: false }), el("p", {}, ...content));
  host.append(
    el("div.pair-card.pair-old", {}, el("h4", {}, p.pairs_old_t),
      el("ul", {}, ...p.pairs.map(x => line("fail", x.old, " ", x.problem)))),
    el("div.pair-card.pair-new.toy", {}, el("h4", {}, p.pairs_new_t),
      el("ul", {}, ...p.pairs.map(x => line("pass", el("strong", {}, x.fix_t), x.fix ? ` ${x.fix}` : null)))));
}

export function mountSplit(host) {
  const s = t("story");
  const vars = { budget: s.budget, hard: s.hard };
  const runName = i => t("common.run", { n: i + 1 });
  const checks = s.checks.map((c, i) => ({ ...c, id: `c${i}` }));

  const out = el("div.out", { tabindex: "0", dataset: { target: "*" }, style: { "--c": "var(--pass-ink)" } });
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
    who.textContent = `${runName(i)}, ${t("common.words", { n: countWords(text) })}`;
    for (const m of out.querySelectorAll("mark.hit")) bind(m);
    // every check runs again on the new wording, and passes again
    stack.classList.remove("recheck"); void stack.offsetWidth; stack.classList.add("recheck");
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

  runBus.addEventListener("run", e => show(e.detail));
  // the button sits right under the reply it rewrites (on phones too: before the checks)
  host.append(el("div.split", {}, el("div.split-col", {}, response, el("div.split-pick", {}, againButton())), stack));
  show(current);
}
