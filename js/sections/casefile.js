// One test case file, read as the test itself: each part of the YAML that
// switches on an evaluator has that evaluator's result beside it, for the run
// shown on the agent's card. Clicking a result opens its individual checks.
import { t } from "../i18n.js";
import { el, tok, mark } from "../ui.js";
import { checkLabel, warningLabel } from "../checks.js";
import { evaluatorStatus } from "./shared.js";

// shown elsewhere on the card (request, reference) or only bookkeeping
const HIDDEN = new Set(["id", "category", "difficulty", "description", "input", "reference_response", "metadata"]);

/** Returns { node, setRun(i) }: the file, and a way to follow the card's model toggle. */
export function renderCase(c, evs) {
  const evOf = Object.fromEntries(evs.evaluators.map(e => [e.block, e.id]));
  const lines = c.yaml.text.split("\n");
  const node = el("div.cf");
  let run = 0;
  const open = new Set();   // evaluator ids whose checks are open

  // top-level keys in file order; llm_judges is split into its two judges
  const parts = Object.entries(c.yaml.blocks)
    .filter(([k]) => !k.includes(".") && !HIDDEN.has(k))
    .sort((a, b) => a[1][0] - b[1][0])
    .flatMap(([k, [s, e]]) => k === "llm_judges"
      ? [{ key: k, s, e: s }, ...["llm_judges.checkeval", "llm_judges.mcq"].filter(j => c.yaml.blocks[j])
          .map(j => ({ key: j, s: c.yaml.blocks[j][0], e: c.yaml.blocks[j][1] }))]
      : [{ key: k, s, e }]);

  function render() {
    const r = c.runs[run];
    const byEv = Object.fromEntries(r.evaluators.map(e => [e.evaluator, e]));
    const rows = parts.map(p => {
      const code = el("pre.cf-code", { html: lines.slice(p.s, p.e + 1).map(yamlLine).join("") });
      const evId = evOf[p.key];
      const ran = evId && byEv[evId];
      if (!ran) return el("div.cf-row.cf-plain", {}, code);
      const checks = Object.entries(ran.checks || {});
      const w = (ran.warnings || []).length;
      const isOpen = open.has(evId);
      const id = `cf-${c.agent}-${evId}`;
      // judges list every question they answered; other evaluators list checks, then warnings
      const list = ran.answers
        ? el("ul.checklist.cf-checks", { id, hidden: !isOpen }, ...ran.answers.map(answerItem))
        : el("ul.checklist.cf-checks", { id, hidden: !isOpen },
          ...checks.map(([cid, ok]) => el("li", {}, mark(ok), el("span", {}, checkLabel(cid)))),
          ...(ran.warnings || []).map(x => el("li", {}, mark("warn"), el("span", {}, warningLabel(x)))));
      const sum = ran.answers
        ? t(ran.answers.length === 1 ? "casefile.answers_one" : "casefile.answers",
            { p: ran.answers.filter(a => a.passed).length, n: ran.answers.length })
        : summary(checks.length, checks.filter(([, ok]) => ok).length, w);
      const btn = el("button.cf-res", { type: "button", "aria-expanded": String(isOpen), "aria-controls": list.id,
        onclick: () => { open.has(evId) ? open.delete(evId) : open.add(evId); render(); } },
        tok(evaluatorStatus(ran)),
        el("span.cf-res-txt", {}, el("b", {}, t(`ev.${evId}.name`)),
          el("small", {}, sum)),
        el("span.cf-caret", { "aria-hidden": "true" }));
      return el("div.cf-row", {}, code, btn, list);
    });
    node.replaceChildren(
      el("p.cf-note", {}, t("casefile.left_out")),
      el("p.cf-run", {}, t("casefile.on", { model: r.execution.model, n: r.execution.run })),
      el("div.cf-file", {}, ...rows));
  }

  // each run starts with its most telling evaluator open
  function openFirst() {
    open.clear();
    const first = c.runs[run].evaluators.find(e => evaluatorStatus(e) !== "pass");
    if (first) open.add(first.evaluator);
  }
  openFirst();
  render();
  return { node, setRun(i) { if (c.runs[i] && i !== run) { run = i; openFirst(); render(); } } };
}

/** One judge question: must / should, the answer, and the judge's reason. */
function answerItem(a) {
  const status = a.passed ? true : a.must === false ? "warn" : false;
  const kind = a.must == null ? null : el("b.cf-kind", {}, t(a.must ? "casefile.must" : "casefile.should"));
  const words = a.id.replace(/^\w+:/, "").replace(/_/g, " ");
  return el("li", {}, mark(status), el("span", {}, kind, kind ? " " : null, words,
    a.chosen ? el("span.cf-pick", {}, t("casefile.picked", { c: String(a.chosen).replace(/_/g, " "), m: String(a.min_acceptable).replace(/_/g, " ") })) : null,
    a.reason ? el("span.cf-reason", {}, a.reason) : null));
}

/** "5 of 7 checks pass, 1 warning"; a part with only "should" questions can only warn. */
function summary(n, pass, w) {
  const warns = w ? t(w === 1 ? "casefile.warnings" : "casefile.warnings_pl", { n: w }) : null;
  if (!n) return warns || t("casefile.no_warnings");
  const checks = t(n === 1 ? "casefile.checks_one" : "casefile.checks", { p: pass, n });
  return warns ? `${checks}, ${warns}` : checks;
}

/** One YAML line as a block, indented by its leading spaces, so a wrapped line hangs under its text. */
function yamlLine(line) {
  const n = line.length - line.trimStart().length;
  const esc = line.trimStart().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = /^#/.test(esc) ? `<span class="c">${esc}</span>`
    : esc.replace(/^(-?\s*)([a-z][a-z0-9_]*):/, '$1<span class="k">$2</span>:');
  return `<span class="ln" style="--i:${n}ch">${body || " "}</span>`;
}
