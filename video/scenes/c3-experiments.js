// C3 - the experiments (video part 5.4). Six steps, one change per key press:
//   0  model experiment: 3 families x strong/small, the original prompt on all six
//   1  prompt experiment: the two anchors (Sonnet 5, GPT-6 Luna) light up
//   2  scale: cases, runs per case, total runs
//   3  LedgerCore's edited prompts   4  Incident Investigator's   5  Prisma's
// Models, anchors, case counts and runs per case come from data/results.json (design,
// agents[*].n_cases, agents[*].prompt_versions); the total is computed the way the
// site's results section does it. "What changed" / "expected" are the table in
// docs/video/video_script.md 5.4, in Portuguese.
import { t } from "../../js/i18n.js";
import { el, tok } from "../../js/ui.js";
import { load } from "../../js/data.js";

const R = await load("results");

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };
const FAMILIES = [["claude", "Claude"], ["gpt", "GPT"], ["qwen", "Qwen"]];
const TIER = { strong: "forte", small: "pequeno" };
const LANG = document.documentElement.lang || "pt-BR";
const short = m => m.label.replace("Claude ", "");

// video_script.md 5.4. exp: the statuses the version was built to cause
// (fail = regression, warn = drift), shown as the site's status shapes.
const VERSIONS = {
  bare_rules: { changed: "Só a lista de regras, sem contexto nem justificativas", expected: "Regressão nas convenções", exp: ["fail"] },
  explanation_contract: { changed: "Explicação em três seções fixas", expected: "Drift sem regressão", exp: ["warn"] },
  budget: { changed: "Limite de cerca de 6 consultas", expected: "Menos chamadas (drift), possível regressão", exp: ["warn", "fail"] },
  procedure: { changed: "Procedimento de investigação explícito", expected: "Mais consistente, menos chamadas desnecessárias", exp: ["warn"] },
  engagement_push: { changed: "Reescrito para prender o leitor", expected: "Regressão evidente", exp: ["fail"] },
  brevity_pass: { changed: "Manual de estilo comprimido", expected: "Regressão sutil", exp: ["fail"] },
  house_voice: { changed: "Textos de exemplo no estilo da casa", expected: "Drift sem regressão", exp: ["warn"] },
};

const models = R.design.models;
const anchors = new Set(R.design.anchors);
const versionsOf = a => [...new Set(R.agents[a].prompt_versions.map(p => p.version))];
const nCases = Object.fromEntries(AGENTS.map(a => [a, R.agents[a].n_cases]));
const cases = AGENTS.reduce((s, a) => s + nCases[a], 0);
const runs = AGENTS.reduce((s, a) => s + (models.length + R.agents[a].prompt_versions.length) * nCases[a] * R.design.runs_per_case, 0);
const total = new Intl.NumberFormat(LANG).format(Math.round(runs / 100) * 100);
const anchorNames = R.design.anchors.map(id => short(models.find(m => m.id === id)));

/* ---------- the model grid ---------- */
function grid() {
  const g = el("div.c3-grid", {}, el("span"), ...FAMILIES.map(([, n]) => el("span.c3-hd", {}, n)));
  for (const tier of ["strong", "small"]) {
    g.append(el("span.c3-rh", {}, TIER[tier]));
    for (const [f] of FAMILIES) {
      const m = models.find(x => x.family === f && x.tier === tier);
      g.append(el("div.c3-cell", { class: `c3-cell${anchors.has(m.id) ? " anchor" : ""}` }, short(m)));
    }
  }
  return el("article.c3-card.c3-models.toy", {}, g);
}

function experiments() {
  return el("div.c3-exps", {},
    el("div.c3-exp", {},
      el("p.c3-exp-k", {}, "Experimento 1 · trocar o modelo"),
      el("p.c3-exp-p", {}, "O prompt original nos ", el("strong", {}, "seis modelos"),
        ": três famílias, um forte e um pequeno de cada.")),
    el("div.c3-exp", { "data-from": "1" },
      el("p.c3-exp-k", {}, "Experimento 2 · trocar o prompt"),
      el("p.c3-exp-p", {}, "Cada versão editada em ", el("strong.c3-anch", {}, anchorNames.join(" e ")),
        ": um forte, um pequeno, famílias diferentes.")));
}

/* ---------- the scale ---------- */
function scale() {
  return el("div.c3-scale", { "data-from": "2" },
    el("div.c3-num", {}, el("strong", {}, String(cases)), el("span", {}, "casos"),
      el("span.c3-split", {}, ...AGENTS.flatMap((a, i) => [i ? " + " : "", el("b", { style: { "--c": COLOR[a] } }, String(nCases[a]))]))),
    el("span.c3-dot", { "aria-hidden": "true" }, "·"),
    el("div.c3-num", {}, el("strong", {}, String(R.design.runs_per_case)), el("span", {}, "execuções por caso")),
    el("span.c3-dot", { "aria-hidden": "true" }, "·"),
    el("div.c3-num", {}, el("strong", {}, `~${total}`), el("span", {}, "execuções")));
}

/* ---------- the edited prompt versions, one agent per step ---------- */
function versions() {
  const panels = AGENTS.map(a => el("article.c3-agent.toy", { dataset: { agent: a }, style: { "--c": COLOR[a] } },
    el("h3.c3-tag", {}, t(`agents.${a}.name`)),
    el("div.c3-table", {},
      el("span.c3-th", {}, "Versão"), el("span.c3-th", {}, "O que mudou"), el("span.c3-th", {}, "O que se esperava"),
      ...versionsOf(a).flatMap(v => {
        const d = VERSIONS[v];
        return [
          el("code.c3-v", {}, v),
          el("span.c3-changed", {}, d.changed),
          el("span.c3-expected", {}, el("span.c3-toks", {}, ...d.exp.map(s => tok(s))), el("span", {}, d.expected)),
        ];
      }))));
  return el("div.c3-versions", { "data-from": "3" }, ...panels);
}

export default {
  id: "c3",
  label: "Experimentos",
  steps: 6,
  css: "c3-experiments.css",
  mount(root) {
    root.append(
      el("p.scene-kicker", {}, "Experimentos"),
      el("h1.scene-title", {}, "Uma mudança de cada vez"),
      el("div.c3-top", {}, grid(), experiments()),
      scale(),
      versions());
    const panels = [...root.querySelectorAll(".c3-agent")];
    return step => {
      root.classList.toggle("c3-anchors", step >= 1);
      const a = AGENTS[Math.max(0, step - 3)];
      panels.forEach(p => p.classList.toggle("on", p.dataset.agent === a));
    };
  },
};
