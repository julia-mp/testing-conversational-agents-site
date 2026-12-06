// C4 - results and conclusion (video part 6, docs/video/video_script.md in the thesis repo).
// Eight steps on three screens, so each screen builds up and earlier cards stay in view:
//   A  the short answer (steps 0-3): drift card, the budget track under it, regression card,
//      separation card, side by side.
//   B  models (steps 4-5): capable or reliable (pass@k x pass^k, GPT-6 Sol x Qwen3.8 A95B),
//      then the one confirmed model difference below it (the chart dims).
//   C  conclusion (steps 6-7): the sentence and three limitations, then the links.
// Numbers come from data/results.json where it holds them; the rest is hardcoded below with
// its source. Animations (count-up, the travelling dot, lines drawing) play when a step is
// reached; the plain DOM is already the final state, so jumping to any step is right.
import { load } from "../../js/data.js";
import { t } from "../../js/i18n.js";
import { el, tok, num, supPass, reduceMotion } from "../../js/ui.js";

const R = await load("results");

/* ---- not in results.json: from video_script.md part 6 (fact-checked 2026-12-05) ---- */
// Response length of explanation_contract: the thesis reports the median log-ratio, +51% /
// +53% (docs/results_ledgercore.md 4.3). results.json only has mean words, whose ratio
// gives +52% / +47%, so the thesis figure is hardcoded.
const EXPL_LENGTH = "+51 a 53%";
const LINKS = {
  site: "https://julia-mp.github.io/testing-conversational-agents-site/",
  repo: "https://github.com/julia-mp/testing-conversational-agents",
};

const H = R.headline;
const M = Object.fromEntries(R.design.models.map(m => [m.id, m]));
const short = id => M[id].label.replace("Claude ", "");
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };
const NAME = { ledgercore: "LedgerCore", incident_investigator: "Incident Investigator", prisma: "Prisma" };
const pct = v => `${Math.round(v * 100)}%`;
const rows = (agent, version) => R.design.anchors.map(an =>
  R.agents[agent].prompt_versions.find(p => p.version === version && p.anchor === an));
const tag = a => el("span.agent-tag.c4-tag", { style: { "--c": COLOR[a] } }, NAME[a]);
const NS = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const c of kids.flat()) if (c != null) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
};

/* ================= screen A: the short answer ================= */
function driftCard() {
  const m = H.length_drift_model_pairs, p = H.length_drift_prompt_rows;
  const stat = (hits, of, what) => el("div.c4-stat", {},
    el("strong.c4-count.c4-anim", { "aria-label": String(hits), style: { "--to": hits } }),
    el("span.c4-of", {}, ` de ${of}`), el("span.c4-what", {}, what));
  return el("article.c4-card.toy", { "data-from": "0" },
    el("h3.c4-h", {}, tok("warn", { label: false }), "Drift: detectado e confirmado"),
    el("p.c4-lede", {}, "O tamanho das respostas mudou de forma significativa em"),
    stat(m.hits, m.of, "trocas de modelo"),
    stat(p.hits, p.of, "trocas de prompt"));
}

function budgetBox() {
  const rs = rows("incident_investigator", "budget");
  const vals = rs.flatMap(r => [r.baseline.tool_calls_mean, r.variant.tool_calls_mean]);
  const hi = Math.ceil(Math.max(...vals) / 2) * 2;       // axis 0..12
  const at = v => `${(v / hi) * 100}%`;
  const track = r => {
    const a = r.baseline.tool_calls_mean, b = r.variant.tool_calls_mean;
    return el("div.c4-track", { style: { "--a": at(a), "--b": at(b) } },
      el("i.c4-shaft"), el("i.c4-dot.from"), el("i.c4-dot.to"));
  };
  const ticks = el("div.c4-ticks", { "aria-hidden": "true" });
  for (let v = 0; v <= hi; v += 3) ticks.append(el("span", { style: { left: at(v) } }, String(v)));
  const cut = rs.map(r => (r.variant.tool_calls_mean - r.baseline.tool_calls_mean) / r.baseline.tool_calls_mean);
  return el("article.c4-card.c4-budget.toy", { "data-from": "1", style: { "--c": COLOR.incident_investigator } },
    el("div.c4-row", {}, tag("incident_investigator"), el("code.c4-code", {}, "budget")),
    el("p.c4-q", {}, "Chamadas de ferramenta por caso"),
    el("div.c4-tracks", {},
      ...rs.flatMap((r, i) => [
        el("span.c4-who", {}, short(r.anchor)),
        track(r),
        el("span.c4-num", {}, el("b", {}, `${num(r.baseline.tool_calls_mean)} → ${num(r.variant.tool_calls_mean)}`),
          el("span.c4-pct", {}, ` ${num(cut[i] * 100, 0)}%`))]),
      el("span"), ticks, el("span")),
    el("p.c4-foot", {}, "cerca de 30% menos chamadas"));
}

function regressionCard() {
  const lost = H.designed_regressions_lost_pass_hat_2, sig = H.pass_rate_significant_prompt_rows;
  // the three versions built to break something, one per agent
  const planned = [["ledgercore", "bare_rules"], ["incident_investigator", "budget"], ["prisma", "engagement_push"]];
  const nCases = Object.values(R.agents).map(a => a.n_cases);
  const list = el("ul.c4-vlist", {}, ...planned.map(([a, v]) => el("li", { style: { "--c": COLOR[a] } },
    el("code.c4-code", {}, v),
    el("span.c4-drops", {}, ...rows(a, v).map(r => el("span", {},
      el("span.c4-mini", {}, short(r.anchor)), ` ${pct(r.baseline.pass_hat_2)} → `, el("b.c4-down", {}, pct(r.variant.pass_hat_2))))))));
  return el("article.c4-card.toy", { "data-from": "2" },
    el("h3.c4-h", {}, tok("fail", { label: false }), "Regressão: vista, não confirmada"),
    el("p.c4-lede", {}, `As três regressões planejadas derrubaram o pass^2 nos dois modelos (${lost.hits} de ${lost.of}):`),
    list,
    el("div.c4-stat.c4-zero", {},
      el("strong.c4-count", {}, String(sig.hits)), el("span.c4-of", {}, ` de ${sig.of}`),
      el("span.c4-what", {}, "trocas de prompt passaram no teste de significância")),
    el("p.c4-foot", {}, `Wilcoxon + Holm, na taxa de aprovação. Com ${Math.min(...nCases)} a ${Math.max(...nCases)} casos por agente, o que limita é o número de casos.`));
}

function separationCard() {
  const ex = H.separation_example;                       // ledgercore / explanation_contract
  const rs = rows(ex.agent, ex.version);
  return el("article.c4-card.toy", { "data-from": "3" },
    el("h3.c4-h", {}, el("span.c4-pair", {}, tok("pass", { label: false }), tok("warn", { label: false })), "Os dois foram separados"),
    el("div.c4-row", {}, tag(ex.agent), el("code.c4-code", {}, ex.version)),
    el("div.c4-sep", {},
      tok("warn", { label: false }),
      el("div", {}, el("p.c4-sh", {}, "O comportamento mudou"),
        el("p", {}, "explicações em seções fixas; respostas ", el("b", {}, EXPL_LENGTH), " mais longas"))),
    el("div.c4-sep", {},
      tok("pass", { label: false }),
      el("div", {}, el("p.c4-sh", {}, "A tarefa não quebrou"),
        el("p", {}, "pass^2 igual ou maior:"),
        ...rs.map(r => el("p.c4-line", {}, el("span.c4-mini", {}, short(r.anchor)),
          ` ${pct(r.baseline.pass_hat_2)} → `, el("b.c4-up", {}, pct(r.variant.pass_hat_2)))))));
}

/* ================= screen B: models ================= */
const comb = (n, k) => { if (k < 0 || k > n) return 0; let v = 1; for (let i = 1; i <= k; i++) v = v * (n - k + i) / i; return v; };
const passAt = (n, c, k) => 1 - comb(n - c, k) / comb(n, k);        // Chen et al.
const passHat = (n, c, k) => comb(c, k) / comb(n, k);               // all k pass
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

function capable() {
  const d = R.passk, n = d.n, N = d.case_ids.length;
  const series = d.configs.map((c, i) => ({
    ...c, cls: i ? "q" : "g", shape: i ? "square" : "circle",
    at: Array.from({ length: n }, (_, k) => mean(c.cells.map(cc => passAt(n, cc, k + 1)))),
    hat: Array.from({ length: n }, (_, k) => mean(c.cells.map(cc => passHat(n, cc, k + 1)))),
    once: c.cells.filter(x => x > 0).length,            // solved at least once
    always: c.cells.filter(x => x === n).length,        // solved in every run
  }));
  const nick = c => c.label.replace(/^(GPT)-6 Sol$/, "GPT").replace(/^Qwen.*$/, "Qwen");

  function chart(kind, title, sub, countOf) {
    const W = 600, Hh = 380, L = 78, Rr = 150, T = 20, B = 50, lo = 0.6;
    const x = k => L + ((k - 1) / (n - 1)) * (W - L - Rr), y = v => T + (1 - (v - lo) / (1 - lo)) * (Hh - T - B);
    const svg = s("svg", { viewBox: `0 0 ${W} ${Hh}`, class: "c4-kchart", "aria-hidden": "true" });
    for (const v of [0.6, 0.7, 0.8, 0.9, 1]) svg.append(s("line", { class: "grid", x1: L, x2: W - Rr, y1: y(v), y2: y(v) }),
      s("text", { x: L - 12, y: y(v) + 8, "text-anchor": "end" }, pct(v)));
    for (let k = 1; k <= n; k++) svg.append(s("text", { x: x(k), y: Hh - 12, "text-anchor": "middle" }, `k=${k}`));
    const ends = series.map(c => ({ c, y: y(c[kind][n - 1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 56) ends[i].y = ends[i - 1].y + 56;
    for (const c of series) {
      const g = s("g", { class: `ser ${c.cls}` });
      g.append(s("polyline", { class: "ln", pathLength: 1, points: c[kind].map((v, i) => `${x(i + 1)},${y(v)}`).join(" ") }));
      c[kind].forEach((v, i) => g.append(c.shape === "square"
        ? s("rect", { x: x(i + 1) - 9, y: y(v) - 9, width: 18, height: 18 })
        : s("circle", { cx: x(i + 1), cy: y(v), r: 10 })));
      const ey = ends.find(e => e.c === c).y;
      g.append(s("text", { class: "end", x: W - Rr + 18, y: ey + 2 }, `${nick(c)} ${pct(c[kind][n - 1])}`),
        s("text", { class: "endsub", x: W - Rr + 18, y: ey + 26 }, `${countOf(c)} de ${N}`));
      svg.append(g);
    }
    return el("div.c4-chart", {}, el("p.c4-ct", {}, title), el("p.c4-cs", {}, sub), svg);
  }

  const legend = el("div.c4-legend", {}, ...series.map(c => el("span", {},
    el(`i.c4-mk.${c.cls}`, { "aria-hidden": "true" }), c.label)));
  // the two configurations share a pass rate (89%); shown as "a × b" if the data ever disagrees
  const rates = [...new Set(series.map(c => pct(R.agents[d.agent].models.find(m => m.id === c.id).pass_rate)))];
  const same = rates.join(" × ");
  return el("div.c4-cap", { "data-from": "4" },
    el("div.c4-capside", {},
      el("p.c4-lede", {}, "Mesma taxa de aprovação:"),
      el("p.c4-big", {}, same),
      legend,
      el("p.c4-note", {}, "A diferença está dentro da faixa de empate: o gráfico mostra o que cada medida mede, não um vencedor.")),
    chart("at", "Capaz: pass@k", "resolveu pelo menos uma vez", c => c.once),
    chart("hat", "Confiável: pass^k", "resolveu todas as vezes", c => c.always));
}

function confirmedCard() {
  const w = H.pass_rate_significant_model_pairs.which[0];
  const pr = id => R.agents[w.agent].models.find(m => m.id === id).pass_rate;
  return el("article.c4-card.c4-confirmed.toy", { "data-from": "5", style: { "--c": COLOR[w.agent] } },
    el("div", {},
      el("h3.c4-h", {}, `A única diferença confirmada entre modelos (1 de ${H.pass_rate_significant_model_pairs.of})`),
      el("div.c4-row", {}, tag(w.agent)),
      el("p.c4-conf", {}, el("b.c4-nw", {}, M[w.b].label), " passou mais que ", el("b.c4-nw", {}, M[w.a].label))),
    el("div.c4-confside", {},
      el("p.c4-rates", {}, `taxa de aprovação ${pct(pr(w.b))} × ${pct(pr(w.a))}`),
      el("p.c4-p", {}, `p_holm = ${num(w.p_holm, 3)}`),
      el("p.c4-foot", {}, "Dois modelos menores, de famílias diferentes: não é efeito de tamanho.")));
}

/* ================= screen C: conclusion ================= */
function conclusion() {
  const verdicts = Object.values(R.agents).flatMap(a => Object.values(a.judges));
  const trusted = verdicts.filter(v => v === "trusted").length;
  const lim = [
    `Só metade dos juízes foi confiável (${trusted} de ${verdicts.length}).`,
    `${R.design.runs_per_case} execuções por caso.`,
    "Agentes fictícios, construídos para o estudo.",
  ];
  return {
    quote: el("p.c4-quote", { "data-from": "6" }, "Os testes automatizados detectam drift com segurança; regressões aparecem, mas confirmá-las pede uma bateria de casos maior."),
    lims: el("div.c4-lims", { "data-from": "6" }, el("p.c4-limt", {}, "Limitações"),
      el("ul", {}, ...lim.map(l => el("li", {}, l)))),
  };
}

function links() {
  const card = (label, url) => el("div.c4-link.toy", {},
    el("p.c4-linkt", {}, label), el("p.c4-url", {}, url));
  return el("div.c4-links", { "data-from": "7" },
    card("Site", LINKS.site.replace(/^https:\/\//, "")),
    card("Repositório", LINKS.repo.replace(/^https:\/\//, "")));
}

/* ================= animations ================= */
// The count-up is a CSS animation of an integer custom property (see c4-results.css), so
// its end state is the true number even if frames stall; restart = drop and re-add .play.
function countUp(node) {
  node.classList.remove("play");
  void node.offsetWidth;
  node.classList.add("play");
}

export default {
  id: "c4",
  label: "Resultados",
  steps: 8,
  css: "c4-results.css",
  mount(root) {
    const screenA = el("div.c4-screen.c4-a", {},
      el("p.scene-kicker", {}, "Resultados"),
      el("h2.scene-title.c4-title", {}, "Principais resultados"),
      el("div.c4-cols", {},
        el("div.c4-col", {}, driftCard(), budgetBox()),
        el("div.c4-col", {}, regressionCard()),
        el("div.c4-col", {}, separationCard())));
    const screenB = el("div.c4-screen.c4-b", {},
      el("p.scene-kicker", {}, `Incident Investigator · ${R.passk.configs.map(c => c.label).join(" × ")}`),
      el("h2.scene-title.c4-title", {}, "Capaz ou confiável?"),
      capable(), confirmedCard());
    const { quote, lims } = conclusion();
    const screenC = el("div.c4-screen.c4-c", {},
      el("p.scene-kicker", {}, "Conclusão"),
      quote, el("div.c4-bottom", {}, lims, links()));
    root.append(screenA, screenB, screenC);
    supPass(root);

    const counts = [...screenA.querySelectorAll(".c4-anim")];
    const track = [...screenA.querySelectorAll(".c4-track")];
    let prev = -1;
    return step => {
      screenA.hidden = step > 3;
      screenB.hidden = step < 4 || step > 5;
      screenC.hidden = step < 6;
      screenB.classList.toggle("dim", step >= 5);
      const motion = !reduceMotion();
      // play an animation only when its step is reached going forward
      if (motion && step === 0 && prev < 0) counts.forEach(countUp);
      if (motion && step === 1 && prev < 1) {
        track.forEach(tr => tr.classList.add("wait"));
        const go = () => track.forEach(tr => tr.classList.remove("wait"));
        requestAnimationFrame(() => requestAnimationFrame(go));
        setTimeout(go, 80);                               // never left waiting if frames stall
      }
      prev = step;
    };
  },
};
