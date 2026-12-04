// Chapter 3: the three agents. Each agent's name tag is a tab sitting on the
// card's top edge; the open card shows its kind and case count, the rules its
// prompt sets, and one real test case.
import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, tok, mark, says, seg } from "../ui.js";
import { renderHighlighted, resultSummary, callText, highlightPython } from "./shared.js";
import { renderCase } from "./casefile.js";
import { checkLabel } from "../checks.js";

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };

let CTX;

export async function mount(host) {
  const [data, evs, anat] = await Promise.all([load("agents"), load("evaluators"), load("anatomy")]);
  CTX = { evs, anat, data };
  const build = { ledgercore: ledger, incident_investigator: incident, prisma };
  const panels = AGENTS.map(a => build[a](data[a]));

  const tabs = AGENTS.map((a, i) => el("button.ag-tab", {
    type: "button", role: "tab", id: `ag-tab-${a}`, "aria-controls": `ag-${a}`, style: { "--c": COLOR[a] },
    onclick: () => select(i), onkeydown: e => keys(e, i) },
    t(`agents.${a}.name`)));

  function select(i, focus = false) {
    tabs.forEach((b, j) => {
      b.setAttribute("aria-selected", String(i === j));
      b.tabIndex = i === j ? 0 : -1;
      panels[j].hidden = i !== j;
    });
    if (focus) tabs[i].focus();
  }
  function keys(e, i) {
    const n = tabs.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    select(to, true);
  }

  host.append(el("div.ag-tabs", { role: "tablist", "aria-label": t("agents.tabs_label") }, ...tabs), ...panels);
  select(0);
}

/** One folder: who the agent is, its prompt's rules, its checks, then the case. */
function card(agent, content, cf, extra = null) {
  const { evs, data } = CTX;
  const used = evs.evaluators.filter(e => e.cases_per_agent[agent] > 0);
  const chip = e => el("a.ev-chip", { href: `#ev-${e.id}` }, t(`ev.${e.id}.name`));
  const rules = t(`agents.${agent}.rules`);
  return el("article.agent.toy", { id: `ag-${agent}`, role: "tabpanel", "aria-labelledby": `ag-tab-${agent}`, dataset: { agent },
    style: { "--c": COLOR[agent] } },
    el("p.ag-kind", {}, t("agents.tab_sub", { kind: t(`agents.${agent}.kind`), n: evs.n_cases[agent] })),
    el("p", { html: t(`agents.${agent}.blurb`) }),

    el("h4.ag-sub", {}, t("agents.rules")),
    el("ol.ag-rules", {}, ...rules.map(r => el("li", {}, el("span", { html: r.text })))),
    el("p.ag-rules-note", {}, t("agents.rules_note")),
    el("details.ag-prompt", {}, el("summary", {}, t("agents.full_prompt")),
      el("p.ag-rules-note", {}, t("agents.full_prompt_note")),
      el("pre.ag-prompt-text", { tabindex: "0" }, data[agent].prompt)),
    extra,

    // rule checks and LLM judges, each linking to its tile in chapter 4
    el("div.checked-by", {},
      el("b", {}, t("agents.oracle")), el("span.ev-chips", {}, ...used.filter(e => e.kind !== "judge").map(chip)),
      el("b", {}, t("agents.judges")), el("span.ev-chips", {}, ...used.filter(e => e.kind === "judge").map(chip))),

    el("p.note", { html: t(`agents.${agent}.case_intro`) }),
    ...content,
    cf ? el("details.casefile", {}, el("summary", {}, t("agents.case_file")), cf.node) : null);
}

/** Every run of the case, one at a time: a toggle, then who answered and how it
 *  came out, then body(run). The case file below follows the same run. */
function runs(list, body, cf) {
  const line = el("div"), slot = el("div");
  const show = (i, again = false) => {
    line.replaceChildren(runLine(list[i]));
    slot.replaceChildren(...body(list[i]));
    cf?.setRun(i);
    // another run, checked again: its marks pulse like the checks in chapter 1
    if (again) for (const n of [line, slot]) { n.classList.remove("ag-recheck"); void n.offsetWidth; n.classList.add("ag-recheck"); }
  };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pick = list.length > 1 ? seg(t("agents.run_pick"),
    list.map((r, i) => ({ value: String(i), label: cap(t("common.run", { n: r.run })) })), "0", v => show(+v, true)) : null;
  pick?.classList.add("ag-run-pick");
  show(0);
  return [pick, line, slot];
}

/** Between the request and the response: who answered, and how the run came out. */
const runLine = r => el("p.ag-run", {},
  t("agents.answered_by", { model: r.model, n: r.run }), " ", tok(r.status, { label: false }), " ",
  el("b", {}, t(`common.${r.status}`)));

const caseFile = agent => {
  const file = CTX.anat.cases.find(c => c.agent === agent);
  return file ? renderCase(file, CTX.evs) : null;
};

function ledger(d) {
  const cf = caseFile("ledgercore");
  return card("ledgercore", [
    says("user", el("p.req", {}, el("q", {}, d.input))),
    ...runs(d.runs, r => [
    // code first, at full width so its lines don't wrap; the checks sit under it
    el("div.agent-grid.code-first", {},
      says("agent", el("pre.code", { tabindex: "0", html: `<code>${highlightPython(r.code)}</code>` })),
      el("div.ag-checks", {},
        el("div", {},
          el("p.listhead", {}, t("agents.ledgercore.tests")),
          el("ul.checklist", {}, ...r.tests.map(x => el("li", {}, mark(x.passed),
            el("span", {}, x.description, el("code.sub", {}, x.assertion)))))),
        el("div", {},
          el("p.listhead", {}, t("agents.ledgercore.static")),
          el("ul.checklist", {}, ...Object.entries(r.static).map(([id, ok]) => el("li", {}, mark(ok), checkLabel(id)))))))], cf)],
    cf);
}

function incident(d) {
  const cf = caseFile("incident_investigator");
  return card("incident_investigator", [
    says("user", el("p.req", {}, el("q", {}, d.input))),
    ...runs(d.runs, incidentRun, cf)],
    cf, tools(d.tools));
}

function incidentRun(d) {
  const req = new Set(d.required_call_indices);
  const steps = d.trace.map((c, i) => el("li.step", {},
    el("span.n", {}, String(i + 1)),
    el("div", {}, el("span.call", {}, callText(c)),
      el("span.tag", { class: `tag ${req.has(i) ? "" : "extra"}` }, req.has(i) ? t("agents.incident_investigator.required") : t("agents.incident_investigator.extra")),
      el("div.res", {}, resultSummary(c.name, c.result)))));
  const answer = el("div.answer", {},
    el("b", {}, t("agents.incident_investigator.answer")), d.answer.root_cause,
    el("div", { style: { marginTop: ".4rem" } }, el("code", {}, `confidence: ${d.answer.confidence}`)));
  return [
    el("div.agent-grid", {},
      says("agent", el("ol.steps", {}, steps)),
      el("div", {},
        says("agent", answer),
        el("p.note", {}, t("agents.incident_investigator.summary_status", { r: req.size, e: d.trace.length - req.size }))))];
}

/** The tools the investigator can call: signature (optional arguments marked ?) and the description it is given. */
function tools(list) {
  if (!list?.length) return null;
  return el("details.ag-prompt", {},
    el("summary", {}, t("agents.incident_investigator.tools", { n: list.length })),
    el("p.ag-rules-note", { html: t("agents.incident_investigator.tools_note") }),
    el("ul.ag-tools", {}, ...list.map(x => el("li", {},
      el("code", {}, x.name, "(", x.params.map(p => p.required ? p.name : `${p.name}?`).join(", "), ")"),
      el("span", {}, x.description)))));
}

function prisma(c) {
  const cf = caseFile("prisma");
  return card("prisma", [
    says("user", el("p.req", {}, el("q", {}, c.input_first_line), " …")),
    ...runs(c.runs, d => prismaRun(d, c.length), cf)],
    cf);
}

function prismaRun(d, length) {
  const spans = d.facts.filter(f => f.start != null).map((f, i) => ({ ...f, n: i + 1, title: f.fact }));
  const factList = el("ul.facts", {}, ...d.facts.map((f, i) => el("li", {},
    mark(d.checks[`required_fact:${f.fact}`] ?? f.start != null),
    el("span.n", {}, String(i + 1)), el("span", {}, f.fact.replace(/_/g, " ")),
    f.alt ? el("code", {}, `“${f.alt}”`) : null)));
  return [
    el("div.agent-grid", {},
      says("agent", el("div.brief", { tabindex: "0" }, renderHighlighted(d.response, spans))),
      el("div", {},
        el("p.listhead", {}, t("agents.prisma.facts")), factList,
        el("p.listhead", {}, t("agents.prisma.body"), ": ", t("common.words_of", { n: d.words.body, max: length.body.hard_max_words ?? length.body.max_words }))))];
}
