// Chapter 2: two new versions of the support bot, each shown next to version A,
// sorted by the same checks, then named (regression, then drift). Every string
// and status comes from i18n (`story`, `compare`): the example is made up, so
// nothing here is loaded from data/.
import { t } from "../i18n.js";
import { el, tok, sequence, avatar } from "../ui.js";
import { renderReply, requestBlock, countWords } from "./story.js";

const GATES = ["say", "notsay", "length", "format", "judge"];
const EXAMPLES = [["regression", "reg"], ["drift", "drift"]];

export function mount(host) {
  host.append(requestBlock(), ...EXAMPLES.map(([v, key]) => example(v, key)));
}

/** One example: A | B side by side, what changed, the machine, then the name for it. */
function example(v, key) {
  const s = t("story");
  const lim = { budget: s.budget, hard: s.hard };
  const b = s.versions[v];
  const words = countWords(b.text);
  const statuses = t(`compare.gate_status.${v}`);
  const all = Object.values(statuses);
  const status = all.includes("fail") ? "fail" : all.includes("warn") ? "warn" : "pass";

  const panel = (label, who, text, marks, st) => el("article.panel.toy", { style: { "--c": "var(--primary)" } },
    el("header", {}, avatar("agent"), el("span.pwho", {}, el("span.ver", {}, label), el("span.who", {}, `${s.agent} · ${who}`)),
      el("span.pstatus", {}, tok(st, { label: false }), t(`common.${st}`))),
    el("div.out", { tabindex: "0", "aria-label": label }, renderReply(text, { marks })),
    el("div.wc", {}, meter(countWords(text), lim)));
  const A = panel(t("compare.version_a"), t("compare.a_who"), s.reference, [], "pass");
  const B = panel(t("compare.version_b"), b.who, b.text, b.marks, status);

  const notes = el("ol.notes", {}, ...b.notes.map((note, i) => el("li", {}, el("b", {}, String(i + 1)),
    el("span", { html: note.replace(/\{(\w+)\}/g, (m, k) => ({ words, ...lim })[k] ?? m) }))));

  const gates = el("div.gates", {}, ...GATES.map(g => el("div.gate", { dataset: { g } },
    el("div.gtop", {}, el("span.gname", {}, t(`compare.gate.${g}`)), tok("idle", { label: false })),
    el("small", {}, " "))));
  const bins = el("div.bins", {}, ...["pass", "warn", "fail"].map(st =>
    el("div.bin", { dataset: { bin: st } }, tok(st), t(`common.${st}`), el("small", {}, t(`status_meaning.${st}`)))));
  const verdict = el("p.verdict", { "aria-live": "polite" });
  const machine = el("div.machine", {},
    el("div.label", {}, el("span", {}, t("compare.machine_label")), el("span", {}, t("compare.precedence"))),
    gates, bins, verdict);

  const steps = GATES.map(g => () => {
    const node = gates.querySelector(`[data-g=${g}]`);
    node.querySelector(".tok").replaceWith(tok(statuses[g]));
    node.querySelector("small").textContent = t(`compare.gate_summary.${v}.${g}`, { words });
    node.classList.add("lit");
    setTimeout(() => node.classList.remove("lit"), 300);
  });
  steps.push(() => {
    bins.querySelector(`[data-bin=${status}]`)?.classList.add("hit");
    verdict.textContent = t(`compare.verdict.${status}`);
  });
  // the machine runs once, when it comes into view (sequence() skips the delay under reduced motion)
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      sequence(steps);
    }, { threshold: 0.45 });
    io.observe(machine);
  } else steps.forEach(f => f());

  const named = el("div.kind-card", { dataset: { k: status } },
    el("h3", {}, tok(status, { label: false }), el("span", {}, t(`compare.${key}_t`))),
    el("p", { html: t(`compare.${key}`) }));

  return el("div.example", { dataset: { status } },
    el("p.how", {}, t(`compare.ex_lead.${v}`)),
    el("div.pair", {}, A, B), notes, machine, named);
}

/** Word count against the budget (tick) and the hard limit (dashed tick). */
function meter(words, { budget, hard }) {
  const scale = hard * 1.12;
  const pct = v => `${Math.min(100, (v / scale) * 100)}%`;
  const cls = words > hard ? "hard" : words > budget ? "over" : "";
  const label = `${t("common.words", { n: words })} · ${t("compare.meter", { budget, hard })}`;
  return el("div", {},
    el("div.wm-row", {}, el("span", {}, t("common.words", { n: words })),
      el("span.tlabel", { style: { left: pct(budget) } }, t("compare.meter_budget", { budget })),
      el("span.tlabel.hard", { style: { left: pct(hard) } }, t("compare.meter_hard", { hard }))),
    el("div.meter", { role: "img", "aria-label": label },
      el("i", { class: cls, style: { width: pct(words) } }),
      el("span.tick", { style: { left: pct(budget) } }),
      el("span.tick.hard", { style: { left: pct(hard) } })));
}
