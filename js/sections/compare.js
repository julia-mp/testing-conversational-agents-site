// Chapter 2: version A of the support bot, then two new versions. Each reply sits
// on the left with its notes, and its own machine runs the same checks beside it.
// Then the names for the two outcomes (regression, drift). Every string and status
// comes from i18n (`story`, `compare`): the example is made up, so nothing here is
// loaded from data/.
import { t } from "../i18n.js";
import { el, tok, sequence, avatar } from "../ui.js";
import { renderReply, requestBlock, countWords } from "./story.js";

const GATES = ["say", "notsay", "length", "format", "judge"];
const KINDS = [["regression", "reg"], ["drift", "drift"]];

export function mount(host) {
  const s = t("story");
  const lim = { budget: s.budget, hard: s.hard };
  const fold = st => { const all = Object.values(st); return all.includes("fail") ? "fail" : all.includes("warn") ? "warn" : "pass"; };

  const row = (v, label, who, text, marks, notes) => {
    const statuses = t(`compare.gate_status.${v}`), status = fold(statuses), words = countWords(text);
    const panel = el("article.panel.toy", { style: { "--c": "var(--primary)" } },
      el("header", {}, avatar("agent"), el("span.pwho", {}, el("span.ver", {}, label), el("span.who", {}, `${s.agent}, ${who}`)),
        el("span.pstatus", {}, tok(status, { label: false }), t(`common.${status}`))),
      el("div.out", { tabindex: "0", "aria-label": label }, renderReply(text, { marks })),
      el("div.wc", {}, meter(words, lim)));
    const list = notes.length ? el("ol.notes", {}, ...notes.map((note, i) => el("li", {}, el("b", {}, String(i + 1)),
      el("span", { html: note.replace(/\{(\w+)\}/g, (m, k) => ({ words, ...lim })[k] ?? m) })))) : null;
    return el("div.vrow", { dataset: { status } },
      el("div.vreply", {}, panel, list),
      machine(v, statuses, status, words));
  };

  const named = el("div.kinds", {}, ...KINDS.map(([v, key]) => {
    const st = fold(t(`compare.gate_status.${v}`));
    return el("div.kind-card", { dataset: { k: st } },
      el("h3", {}, tok(st, { label: false }), el("span", {}, t(`compare.${key}_t`))),
      el("p", { html: t(`compare.${key}`) }));
  }));

  host.append(requestBlock(),
    row("reference", t("compare.version_a"), t("compare.a_who"), s.reference, [], []),
    ...KINDS.map(([v]) => row(v, t(`compare.names.${v}`), s.versions[v].who, s.versions[v].text, s.versions[v].marks, s.versions[v].notes)),
    named);
}

/** One reply's machine: the five checks light up in turn, then the bin it lands in. */
function machine(v, statuses, status, words) {
  const gates = el("div.gates", {}, ...GATES.map(g => el("div.gate", { dataset: { g } },
    el("div.gtop", {}, el("span.gname", {}, t(`compare.gate.${g}`)), tok("idle", { label: false })),
    el("small", {}, " "))));
  const bins = el("div.bins", {}, ...["pass", "warn", "fail"].map(st =>
    el("div.bin", { dataset: { bin: st } }, tok(st), t(`common.${st}`))));
  const verdict = el("p.verdict", { "aria-live": "polite" });
  const box = el("div.machine.side", {},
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
  // runs once, when it comes into view (sequence() skips the delay under reduced motion)
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      sequence(steps);
    }, { threshold: 0.45 });
    io.observe(box);
  } else steps.forEach(f => f());
  return box;
}

/** Word count against the budget (tick) and the hard limit (dashed tick). */
function meter(words, { budget, hard }) {
  const scale = hard * 1.12;
  const pct = v => `${Math.min(100, (v / scale) * 100)}%`;
  const cls = words > hard ? "hard" : words > budget ? "over" : "";
  const label = `${t("common.words", { n: words })}, ${t("compare.meter", { budget, hard })}`;
  return el("div", {},
    el("div.wm-row", {}, el("span", {}, t("common.words", { n: words })),
      el("span.tlabel", { style: { left: pct(budget) } }, t("compare.meter_budget", { budget })),
      el("span.tlabel.hard", { style: { left: pct(hard) } }, t("compare.meter_hard", { hard }))),
    el("div.meter", { role: "img", "aria-label": label },
      el("i", { class: cls, style: { width: pct(words) } }),
      el("span.tick", { style: { left: pct(budget) } }),
      el("span.tick.hard", { style: { left: pct(hard) } })));
}
