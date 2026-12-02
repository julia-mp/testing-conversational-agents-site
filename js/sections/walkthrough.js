import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, tok, mark, seg, sequence, mockBadge, avatar } from "../ui.js";
import { checkLabel, warningLabel } from "../checks.js";
import { evaluatorStatus, judgeBadge } from "./shared.js";

const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };
const MAX_PASSED = 4;   // passed checks shown before "+N more"

export async function mount(host) {
  const [data, judges] = await Promise.all([load("executions"), load("judges")]);
  const byLabel = Object.fromEntries(data.executions.map(e => [e.label, e]));
  let current = "warn", compare = false, cancels = [];

  const grid = el("div.walk-grid.one");
  const note = el("p.note");
  const picker = seg(t("framework.walk_pick"), ["pass", "warn", "fail", "error"].map(s => ({
    value: s, label: t(`common.${s}`) })), current, v => { current = v; compare = false; box.checked = false; play(); });
  const box = el("input", { type: "checkbox", onchange: e => { compare = e.target.checked; play(); } });
  const replay = el("button.btn", { type: "button", onclick: () => play() }, t("framework.walk_replay"));
  host.append(el("div.walk-ctl", {}, picker, el("label", {}, box, t("framework.walk_compare")), replay), note, grid);

  function play() {
    cancels.forEach(c => c()); cancels = [];
    const runs = compare ? [byLabel.warn, byLabel.fail] : [byLabel[current]];
    grid.className = `walk-grid ${compare ? "two" : "one"}`;
    picker.querySelectorAll("button").forEach(b => { b.disabled = compare; });
    grid.replaceChildren(...runs.map(r => machine(r, judges, c => cancels.push(c))));
    note.textContent = compare ? t("framework.walk_compare_note") : current === "error" ? t("framework.walk_error_note") : "";
  }
  play();
}

function machine(run, judges, onCancel) {
  const gates = run.evaluators.map(ev => {
    const status = evaluatorStatus(ev);
    const passed = Object.entries(ev.checks).filter(([, v]) => v);
    const failed = Object.entries(ev.checks).filter(([, v]) => !v);
    const lines = [
      ...failed.map(([id]) => el("li", {}, mark(false), checkLabel(id))),
      ...ev.warnings.map(w => el("li", {}, mark("warn"), warningLabel(w))),
      ...passed.slice(0, MAX_PASSED).map(([id]) => el("li", {}, mark(true), checkLabel(id))),
      ev.error ? el("li", {}, mark("error"), el("span", {}, ev.error)) : null,
    ];
    if (passed.length > MAX_PASSED) lines.push(el("li.collapsed-checks", {}, t("framework.walk_more", { n: passed.length - MAX_PASSED })));
    const node = el("div.wgate", {},
      el("header", {}, t(`framework.ev.${ev.evaluator}.name`), judgeBadge(ev.evaluator, run.agent, judges),
        el("i.tok", { "data-s": "idle", "aria-hidden": "true" })),
      el("ul.checklist", {}, lines));
    return { node, status };
  });
  const rungs = ["fail", "error", "warn", "pass"].map(s =>
    el("li", { dataset: { s } }, tok(s), el("span", {}, t(`framework.ladder.${s}`)), el("b.ans")));
  const verdict = el("p.verdict", { "aria-live": "polite" });
  const m = el("div.machine", {},
    el("div.label", {},
      el("span.walk-meta", {}, el("span.chip", { style: { "--c": COLOR[run.agent] } }, el("i"), t(`agents.${run.agent}.name`)),
        `${run.case_id} · ${run.model} · ${t("common.run", { n: run.run })}`, run._mock ? mockBadge(t("common.illustrative")) : null),
      el("span", {}, t("hero.precedence"))),
    el("div.gates", { style: { gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))" } }, gates.map(g => g.node)),
    el("div", {}, el("p.listhead", { style: { marginTop: 0 } }, t("framework.walk_ladder_t")), el("ol.ladder", {}, rungs)),
    verdict,
    el("details.walk-resp", { style: { "--c": COLOR[run.agent] } }, el("summary", {}, avatar("agent", { small: true }), " ", t("framework.walk_response")), el("pre", { tabindex: "0" }, run.response)));

  const answers = {
    fail: gates.some(g => g.status === "fail"),
    error: run.evaluators.some(e => e.error) || !!run.error,
    warn: gates.some(g => g.status === "warn"),
    pass: true,
  };
  const steps = gates.map(g => () => {
    g.node.classList.add("on", "lit");
    g.node.querySelectorAll("li").forEach(li => li.classList.add("on"));
    g.node.querySelector("header .tok").replaceWith(tok(g.status));
    setTimeout(() => g.node.classList.remove("lit"), 300);
  });
  // walk down the ladder until the first "yes"
  for (const r of rungs) {
    const s = r.dataset.s;
    steps.push(() => {
      r.classList.add("checked");
      r.querySelector(".ans").textContent = s === "pass" ? "" : answers[s] ? t("common.yes") : t("common.no");
      if (answers[s]) { r.classList.add("hit"); verdict.textContent = t(`framework.walk_verdict.${s}`); }
    });
    if (answers[s]) break;
  }
  onCancel(sequence(steps, 420));
  return m;
}
