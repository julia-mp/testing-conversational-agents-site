import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, tok, seg, sequence, nf, $, avatar } from "../ui.js";
import { checkLabel, warningLabel } from "../checks.js";
import { renderBrief, wordMeter, evaluatorStatus, judgeBadge } from "./shared.js";

export async function mount(host) {
  const [hero, judges] = await Promise.all([load("hero"), load("judges")]);
  const section = host.closest("section");
  const lim = hero.length.body;

  const input = el("div.input", {}, avatar("user"),
    el("span", { html: t("hero.input_who", { words: nf(hero.input_words) }) }),
    el("q", {}, firstSentences(hero.input, 2)),
    el("details", {}, el("summary", {}, t("hero.input_show")), el("div.dossier", { tabindex: "0" }, hero.input)));

  const panel = (side, data, label, who) => {
    const out = el("div.out", { tabindex: "0", "aria-label": label });
    const status = el("span.pstatus");
    const meter = el("div.wc");
    const art = el("article.panel.toy", { style: { "--c": "var(--prisma)" } },
      el("header", {}, avatar("agent"), el("span.pwho", {}, el("span.ver", {}, label), el("span.who", {}, who)), status),
      out, meter);
    return { art, out, status, meter, who: art.querySelector(".who") };
  };
  const A = panel("a", hero.a, t("hero.version_a"), `${hero.a.model} · ${t("common.run", { n: hero.a.run })}`);
  const B = panel("b", null, t("hero.version_b"), "");
  A.out.append(renderBrief(hero.a.response));
  A.status.append(tok(hero.a.status));
  A.meter.append(wordMeter(hero.a.words.body, lim, t));

  const notes = el("ol.notes", { "aria-live": "polite" });
  const gates = el("div.gates");
  const bins = el("div.bins", {}, ...["pass", "warn", "fail"].map(s =>
    el("div.bin", { dataset: { bin: s } }, tok(s), t(`common.${s}`), el("small", {}, t(`status_meaning.${s}`)))));
  const verdict = el("p.verdict", { "aria-live": "polite" });
  const machine = el("div.machine", {},
    el("div.label", {}, el("span", {}, t("hero.machine_label")), el("span", {}, t("hero.precedence"))),
    gates, bins, verdict);

  let cancel = () => {};
  function show(v, animate) {
    cancel();
    const b = hero.b[v];
    section.dataset.status = b.status;
    B.who.textContent = v === "baseline"
      ? `${b.model} · ${t("common.run", { n: b.run })} · ${t("hero.same_model")}`
      : `${b.model} · ${t("common.run", { n: b.run })} · ${t("hero.changed_to", { model: b.model })}`;
    B.out.replaceChildren(renderBrief(b.response, b.marks));
    B.status.replaceChildren(tok(b.status));
    B.meter.replaceChildren(wordMeter(b.words.body, lim, t));
    notes.replaceChildren(...(b.marks.length
      ? b.marks.map(m => el("li", {}, el("b", {}, String(m.n)),
          el("span", { html: t(`hero.notes.${v}.${m.n}`, { body: b.words.body, soft: lim.max_words }) })))
      : [el("li", {}, t("hero.notes_none"))]));

    gates.replaceChildren(...b.evaluators.map(ev => {
      const g = el("div.gate", { dataset: { ev: ev.evaluator } },
        el("div.gtop", {}, el("span.gname", {}, t(`framework.ev.${ev.evaluator}.name`)), tok("idle", { label: false })),
        el("small", {}, " "));
      const badge = judgeBadge(ev.evaluator, "prisma", judges);
      if (badge) g.querySelector(".gtop").after(badge);
      return g;
    }));
    bins.querySelectorAll(".bin").forEach(x => x.classList.remove("hit"));
    verdict.textContent = "";

    const steps = b.evaluators.map(ev => () => {
      const g = gates.querySelector(`[data-ev=${ev.evaluator}]`);
      const s = evaluatorStatus(ev);
      g.querySelector(".tok").replaceWith(tok(s));
      g.querySelector("small").replaceChildren(gateSummary(ev, b, lim));
      g.classList.add("lit");
      setTimeout(() => g.classList.remove("lit"), 300);
    });
    steps.push(() => {
      bins.querySelector(`[data-bin=${b.status}]`)?.classList.add("hit");
      verdict.textContent = t(`hero.verdict.${b.status}`);
    });
    if (animate) cancel = sequence(steps);
    else steps.forEach(f => f());
  }

  const toggle = seg(t("hero.toggle_label"), [
    { value: "baseline", label: t("hero.toggle_baseline") },
    { value: "regression", label: t("hero.toggle_regression") },
    { value: "drift", label: t("hero.toggle_drift") },
  ], "regression", v => show(v, true));

  host.append(toggle, input, el("div.pair", {}, A.art, B.art), notes, machine,
    el("p.hero-foot", {}, t("hero.footnote", { a: `${hero.a.model}, ${t("common.run", { n: hero.a.run })}` })));
  show("regression", false);

  // "why it's hard": three runs, same model
  const why = $("#why-runs");
  if (why) {
    const runs = hero.same_model_runs;
    why.append(
      el("div.runs", {}, ...runs.runs.map(r => el("div.run", {},
        el("small", {}, t("common.run", { n: r.run }), tok(r.status)), r.first_sentence))),
      el("p.caption", {}, t("why.runs_caption", { model: runs.model })),
      el("p.assert", {}, tok("fail"), t("why.assert")));
  }
}

function gateSummary(ev, b, lim) {
  const failed = Object.entries(ev.checks).filter(([, ok]) => !ok).map(([k]) => k);
  if (ev.evaluator === "LengthEvaluator") {
    return document.createTextNode(t("hero.length_gate", { n: b.words.body, soft: lim.max_words, hard: lim.hard_max_words }));
  }
  if (failed.length) return checkLabel(failed[0]);
  if (ev.warnings.length) return warningLabel(ev.warnings[0]);
  const n = Object.keys(ev.checks).length;
  return document.createTextNode(t("common.n_checks_pass", { n }));
}

function firstSentences(text, n) {
  const flat = text.replace(/\s+/g, " ").trim();
  const parts = flat.match(/[^.!?]+[.!?]+/g) || [flat];
  return parts.slice(0, n).join("").trim();
}
