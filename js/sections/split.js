// Hero: one real Prisma response, decomposed into the checks its test case declares.
// Point at (or focus) a check to light up the part of the text it looks at.
import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, tok, mark, avatar, nf } from "../ui.js";
import { judgeBadge } from "./shared.js";

export async function mount(host) {
  const [hero, judges] = await Promise.all([load("hero"), load("judges")]);
  const a = hero.a;
  const text = a.response;
  const evs = Object.fromEntries(a.evaluators.map(e => [e.evaluator, e]));
  const lim = hero.length;

  // ---- pins: one number per check that points at a piece of the text
  const pinned = [
    ...a.spans.filter(s => s.check.startsWith("required_fact:")),
    ...a.spans.filter(s => s.check.startsWith("must_contain:")),
  ].map((s, i) => {
    let end = s.end;                       // highlight whole words ("self-report" -> "self-reported")
    while (end < text.length && /[\p{L}\p{N}]/u.test(text[end])) end++;
    return { ...s, end, n: i + 1 };
  });
  const pinOf = Object.fromEntries(pinned.map(p => [p.check, p.n]));

  // ---- the response, with headline / body as targets and spans as pins
  const cut = text.indexOf("\n");
  const headline = text.slice(0, cut);
  const bodyStart = text.slice(cut).search(/\S/) + cut;
  const head = el("h4", { dataset: { target: "headline" } }, ...pieces(headline, 0));
  const paras = [];
  const re = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;
  re.lastIndex = bodyStart;
  let m;
  while ((m = re.exec(text))) paras.push(el("p", {}, ...pieces(m[0], m.index)));
  const body = el("div.split-body", { dataset: { target: "body" } }, ...paras);

  function pieces(str, offset) {
    const out = [];
    let pos = 0;
    for (const p of pinned.filter(p => p.start >= offset && p.end <= offset + str.length).sort((x, y) => x.start - y.start)) {
      const s = p.start - offset, e = p.end - offset;
      if (s < pos) continue;
      out.push(str.slice(pos, s).replace(/\n/g, " "));
      out.push(el("mark.hit", { dataset: { target: p.check } }, str.slice(s, e), el("sup", {}, String(p.n))));
      pos = e;
    }
    out.push(str.slice(pos).replace(/\n/g, " "));
    return out;
  }

  const total = a.evaluators.reduce((n, e) => n + Object.keys(e.checks).length, 0);
  const passed = a.evaluators.reduce((n, e) => n + Object.values(e.checks).filter(Boolean).length, 0);

  const response = el("article.panel.toy.split-resp", { style: { "--c": "var(--prisma)" } },
    el("header", {}, avatar("agent"),
      el("span.pwho", {}, el("span.ver", {}, t("split.resp_title")),
        el("span.who", {}, `${a.model} · ${t("common.run", { n: a.run })}`))),
    el("div.out", { tabindex: "0", "aria-label": t("split.resp_title") }, head, body));

  // ---- the checks, grouped by evaluator
  const item = (id, ok, label, { target, sub } = {}) => {
    const n = pinOf[id];
    const li = el("li", { dataset: { target: target || (n ? id : "") }, tabindex: target || n ? "0" : null },
      mark(ok), n ? el("b.pin", { "aria-hidden": "true" }, String(n)) : null,
      el("span", {}, label, sub ? el("span.sub", {}, sub) : null));
    return li;
  };

  const facts = evs.RequiredFactsEvaluator;
  const rules = evs.TextRuleEvaluator;
  const fmt = evs.FormatEvaluator;
  const len = evs.LengthEvaluator;
  const ce = evs.CheckEvalJudge;
  const mcq = evs.MCQJudge;

  const notAsserted = Object.keys(rules.checks).filter(k => k.startsWith("must_not_assert:")).map(k => k.slice(16));
  const fmtPatterns = Object.keys(fmt.checks).filter(k => k.startsWith("format_must_not_match:"));
  const fmtHints = t("split.format_hints");

  const groups = [
    {
      ev: facts, title: t("split.g_facts"), kind: "rule",
      items: Object.entries(facts.checks).map(([id, ok]) => item(id, ok, t(`split.facts.${id.split(":")[1]}`))),
    },
    {
      ev: rules, title: t("split.g_rules"), kind: "rule",
      items: [
        ...Object.entries(rules.checks).filter(([id]) => id.startsWith("must_contain:"))
          .map(([id, ok]) => item(id, ok, el("span", { html: t("split.contains", { term: id.slice(13) }) }))),
        item("must_not_assert", notAsserted.every(x => rules.checks[`must_not_assert:${x}`]),
          t("split.not_asserted", { n: notAsserted.length }),
          { sub: notAsserted.map(x => `“${x}”`).join(", ") }),
      ],
      note: t("split.counted", { n: Object.keys(rules.checks).length }),
    },
    {
      ev: len, title: t("split.g_length"), kind: "rule",
      items: [
        item("len_h", len.checks.length_headline_hard_max_words,
          t("split.len_headline", { n: a.words.headline, max: lim.headline.hard_max_words }), { target: "headline" }),
        item("len_b", len.checks.length_body_hard_max_words,
          t("split.len_body", { n: nf(a.words.body), max: lim.body.hard_max_words }), { target: "body" }),
      ],
    },
    {
      ev: fmt, title: t("split.g_format"), kind: "rule",
      items: [
        item("fmt_h", fmt.checks.format_headline_line && fmt.checks.format_body_present, t("split.format_shape"), { target: "headline" }),
        ...fmtPatterns.map((id, i) => item(id, fmt.checks[id], fmtHints[i] ?? id)),
      ],
    },
    {
      ev: ce, title: t("split.g_judge"), kind: "judge",
      items: [...Object.entries(ce.checks), ...Object.entries(mcq.checks)].map(([id, ok]) => {
        const r = ce.reasons?.[id] || mcq.reasons?.[id];
        return el("li", {}, mark(ok), el("details", {},
          el("summary", {}, t(`split.judge.${id.split(":")[1]}`), " ",
            id.startsWith("mcq:") ? judgeBadge("MCQJudge", "prisma", judges) : null),
          r ? el("p.reason", {}, el("small", {}, t("split.judge_said")), " ", r.reason) : null));
      }),
    },
  ];

  const stack = el("div.split-checks", {}, ...groups.map(g => {
    const ok = g === groups[4] ? [ce, mcq] : [g.ev];
    const n = ok.reduce((s, e) => s + Object.keys(e.checks).length, 0);
    const p = ok.reduce((s, e) => s + Object.values(e.checks).filter(Boolean).length, 0);
    return el("section.sgroup.obj", {},
      el("header", {}, el("h3", {}, g.title),
        el("span.kind", { class: `kind kind-${g.kind}` }, t(`split.kind_${g.kind}`)),
        el("span.count", {}, `${p}/${n}`)),
      el("ul.checklist", {}, g.items),
      g.note ? el("p.gnote", {}, g.note) : null);
  }));

  const summary = el("p.split-sum", {},
    el("span", { html: t("split.summary", { n: total, p: passed }) }), tok(a.status), t(`common.${a.status}`));

  host.append(el("div.split", {}, response, stack), summary);

  // ---- linking: check -> text
  const light = target => {
    host.querySelectorAll(".on").forEach(x => x.classList.remove("on"));
    if (!target) return;
    host.querySelectorAll(`[data-target="${CSS.escape(target)}"]`).forEach(x => x.classList.add("on"));
  };
  for (const li of stack.querySelectorAll("li[data-target]:not([data-target=''])")) {
    const tg = li.dataset.target;
    li.addEventListener("mouseenter", () => light(tg));
    li.addEventListener("focus", () => light(tg));
    li.addEventListener("mouseleave", () => light(null));
    li.addEventListener("blur", () => light(null));
  }
  for (const mk of response.querySelectorAll("mark.hit")) {
    const tg = mk.dataset.target;
    mk.addEventListener("mouseenter", () => light(tg));
    mk.addEventListener("mouseleave", () => light(null));
  }
}
