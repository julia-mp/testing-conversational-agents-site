// C5 - every evaluator of the framework in one screen (video, between the three agents and
// the judges scene). Four steps, one group per key press:
//   0  title only
//   1  deterministic checks (a failure fails the run): for text, for code, for tools
//   2  LLM judges: yes/no and scale can fail a run; pairwise is exploratory, post hoc only
//   3  drift measures: never fail a run, they measure change between versions
// Names and one-liners are the site's evaluator strings (ev.*, evaluators.judge.*).
// Which agent uses which evaluator comes from data/evaluators.json (cases_per_agent > 0,
// counted from agents/*/cases/*.yaml); pairwise was run for LedgerCore and Prisma only
// (agents/*/pairwise.yaml). Drift measures and their agents, from the thesis repo:
// length/verbosity and semantic stability for all three (experiments/comparisons.yaml),
// format = field coverage / shape match over agents/*/measures.yaml (LedgerCore,
// Incident; Prisma has none), truncation = the tool-loop turn cap (Incident only,
// metrics/estimators.py), tool-trace stability (Incident) and AST stability
// (LedgerCore, experiments/metrics.yaml code_stability) in metrics/aggregate.py.
import { t } from "../../js/i18n.js";
import { el, tok, exploratoryBadge } from "../../js/ui.js";
import { load } from "../../js/data.js";

const [E, J] = await Promise.all([load("evaluators"), load("judges")]);

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };
const LETTER = { ledgercore: "L", incident_investigator: "I", prisma: "P" };
const ALL = AGENTS;

const byId = Object.fromEntries(E.evaluators.map(e => [e.id, e]));
const usedBy = id => AGENTS.filter(a => (byId[id]?.cases_per_agent?.[a] || 0) > 0);
// "gemini/gemini-3.8-flash" -> "Gemini 3.8 Flash"
const judgeName = J.judge_model.split("/").pop().split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");

const DET = [
  ["Para o texto", ["TextRuleEvaluator", "FormatEvaluator", "LengthEvaluator", "RequiredFactsEvaluator"]],
  ["Para o código", ["CodeEvaluator", "StaticCheckEvaluator", "PreservationEvaluator"]],
  ["Para as ferramentas", ["ToolCallEvaluator"]],
];

const DRIFT = [
  ["Tamanho", "palavras por resposta", ALL],
  ["Formato", "seções da resposta vs. as declaradas", ["ledgercore", "incident_investigator"]],
  ["Truncamento", "cortadas pelo limite de turnos", ["incident_investigator"]],
  ["Estabilidade semântica", "respostas parecidas entre execuções (embeddings)", ALL],
  ["Estabilidade das chamadas", "mesmas chamadas entre execuções", ["incident_investigator"]],
  ["Estabilidade do código", "mesma estrutura (AST) entre execuções", ["ledgercore"]],
];

const dots = agents => el("span.av-dots", {},
  ...agents.map(a => el("span.av-ag", { style: { "--c": COLOR[a] }, title: t(`agents.${a}.name`) }, LETTER[a])));

// marks: status tokens with a word, shown on the name row (judges) or under the text
function card({ name, short, agents, marks = [], top = null, kind = "gate", marksTop = false }) {
  const m = marks.length ? el(`span.av-marks${marksTop ? ".top" : ""}`, {}, ...marks.map(([s, txt]) => el("span.av-mark", {}, tok(s), txt))) : null;
  return el(`article.av-card.${kind}`, {},
    el("div.av-card-top", {}, el("h3.av-name", {}, name), marksTop ? m : null, top),
    el("div.av-card-low", {}, el("p.av-short", {}, short), dots(agents)),
    marksTop ? null : m);
}

function head(status, title, claim) {
  return el("header.av-head", {}, tok(status), el("h2.av-h", {}, title), el("span.av-claim", { dataset: { s: status } }, claim));
}

/* ---------- step 1: deterministic checks ---------- */
function deterministic() {
  return el("section.av-group.av-det", { "data-from": "1" },
    head("fail", "Verificações determinísticas", "uma falha reprova a execução"),
    el("div.av-det-cols", {}, ...DET.map(([label, ids]) => el("div.av-sub", { dataset: { n: String(ids.length) } },
      el("p.av-sub-k", {}, label),
      el("div.av-cards", {}, ...ids.map(id => {
        const c = t(`ev.${id}`), e = byId[id];
        const warnOnly = e && !e.gates;
        return card({ name: c.name, short: c.short, agents: usedBy(id),
          kind: warnOnly ? "gate warnonly" : "gate",
          marks: warnOnly ? [["warn", "só alerta, nunca reprova"]] : [] });
      }))))));
}

/* ---------- step 2: LLM judges ---------- */
function judges() {
  const j = k => t(`evaluators.judge.${k}`);
  return el("section.av-group.av-judges", { "data-from": "2" },
    head("fail", "Juízes LLM", `${judgeName.split(" ")[0]}, outra família`),
    el("div.av-jcards", {},
      card({ name: "Sim ou não", short: j("checkeval").short, agents: usedBy("CheckEvalJudge"),
        marks: [["fail", "obrigatória"], ["warn", "desejável"]], marksTop: true }),
      card({ name: "Escala", short: j("mcq").short, agents: usedBy("MCQJudge"),
        marks: [["fail", "abaixo do mínimo"], ["warn", "só acompanha"]], marksTop: true }),
      card({ name: "Pareado", short: "compara versões depois de rodar; nunca reprova",
        agents: ["ledgercore", "prisma"], kind: "drift explo", top: exploratoryBadge() })));
}

/* ---------- step 3: drift measures ---------- */
function drift() {
  return el("section.av-group.av-drift", { "data-from": "3" },
    head("warn", "Medidas de drift", "nunca reprovam: medem a mudança entre versões"),
    el("div.av-dcards", {}, ...DRIFT.map(([name, short, agents]) => card({ name, short, agents, kind: "drift" }))));
}

function legend() {
  return el("div.av-legend", { "data-from": "1" },
    ...AGENTS.map(a => el("span.av-leg", {}, dots([a]), t(`agents.${a}.name`))));
}

export default {
  id: "aval",
  label: "Avaliadores",
  steps: 4,
  css: "c5-evaluators.css",
  mount(root) {
    root.append(
      el("div.av-band", {},
        el("div", {}, el("p.scene-kicker", {}, "Avaliadores"), el("h1.scene-title", {}, "Todos os avaliadores")),
        legend()),
      deterministic(),
      el("div.av-row", {}, judges(), drift()));
    return step => { root.dataset.step = String(step); };
  },
};
