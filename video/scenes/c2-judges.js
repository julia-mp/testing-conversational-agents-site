// C2 - judges and calibration (video part 4.4). Three steps, each adds one block:
//   0  the judge: Gemini 3.8 Flash, another family than the tested models; yes/no and scales
//   1  calibration in one picture: five people and the judge answer the same item;
//      the acceptance rule (at least as good as a typical annotator)
//   2  the six-judge scoreboard, from data/judges.json
// Facts come from data/judges.json (judge model, statuses, annotator count),
// data/agree.json (the example item and its real answers) and data/results.json
// (the tested families).
import { t } from "../../js/i18n.js";
import { el, avatar } from "../../js/ui.js";
import { load } from "../../js/data.js";

const [J, AG, R] = await Promise.all([load("judges"), load("agree"), load("results")]);

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };
const STYLE = { checkeval: "Sim ou não", mcq: "Escala" };
const MARK = { trusted: "ok", exploratory: "explo", not_assessable: "na" };

// "gemini/gemini-3.8-flash" -> "Gemini 3.8 Flash"
const judgeName = J.judge_model.split("/").pop().split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
const FAMILY_NAME = { claude: "Claude", gpt: "GPT", qwen: "Qwen" };
const families = [...new Set(R.design.models.map(m => m.family))].map(f => FAMILY_NAME[f] || f);

const judgeAvatar = () => el("span.c2-judge-av", {}, avatar("agent"));

/* ---------- step 0: the judge ---------- */
function judgeCard() {
  const ladder = el("span.c2-ladder", { "aria-hidden": "true" }, ...[1, 2, 3, 4].map(k => el("i", { class: k === 3 ? "on" : "" })));
  return el("article.c2-card.c2-judge.toy", {},
    el("div.c2-judge-head", {}, judgeAvatar(),
      el("div", {}, el("p.c2-label", {}, "O juiz"), el("h2.c2-model", {}, judgeName))),
    el("div.c2-fams", {},
      el("p", {}, el("span.c2-fam-k", {}, "Agentes testados"), ...families.map(f => el("span.c2-chip", {}, f))),
      el("p", {}, el("span.c2-fam-k", {}, "Juiz"), el("span.c2-chip.rose", {}, judgeName.split(" ")[0]))),
    el("p.c2-note", {}, "Outra família: um juiz tende a favorecer respostas da própria família."),
    el("div.c2-types", {},
      el("div.c2-type", {}, el("span.c2-yn", {}, el("b", {}, "sim"), el("b", {}, "não")),
        el("span", {}, el("strong", {}, "Sim ou não"), el("br"), "uma pergunta por critério")),
      el("div.c2-type", {}, ladder,
        el("span", {}, el("strong", {}, "Escala"), el("br"), "coloca a resposta num nível"))));
}

/* ---------- step 1: calibration ---------- */
function calibration() {
  const it = AG.items[0];
  const n = it.humans.yes + it.humans.no;
  // real counts for this item; who said what is not shown, so the "no" answers go last
  const answers = Array.from({ length: n }, (_, k) => (k < it.humans.yes ? "yes" : "no"));
  const firstSentence = it.question.slice(0, it.question.indexOf("?") + 1);
  return el("article.c2-card.c2-calib.toy", { "data-from": "1" },
    el("p.c2-label", {}, `Calibração: ${J.annotators} pessoas e o juiz, as mesmas respostas`),
    el("div.c2-item", {},
      el("span.c2-item-k", {}, "Mesma resposta, mesma pergunta"),
      el("p.c2-q", { lang: "en" }, `“${firstSentence}”`)),
    el("div.c2-raters", {},
      ...answers.map(a => el("div.c2-rater", {}, avatar("user"), el("span.c2-ans", { dataset: { a } }, t(`common.${a}`)))),
      el("span.c2-vs", { "aria-hidden": "true" }),
      el("div.c2-rater.judge", {}, judgeAvatar(), el("span.c2-ans", { dataset: { a: it.judge.answer } }, t(`common.${it.judge.answer}`)))),
    el("p.c2-rule", {},
      "Aceito se ", el("strong", {}, "concorda com as pessoas pelo menos tanto quanto uma pessoa típica"),
      " concorda com as outras."));
}

/* ---------- step 2: the scoreboard ---------- */
const STATUS_TXT = { trusted: "confiável", exploratory: "exploratório", not_assessable: "não avaliável" };
const status = v => el(`span.c2-status.${MARK[v]}`, {}, el("i", { "aria-hidden": "true" }), STATUS_TXT[v]);
const WHY = { not_assessable: "pessoas e juiz disseram sim para tudo" };

function scoreboard() {
  const all = AGENTS.flatMap(a => ["checkeval", "mcq"].map(s => J.status[a][s]));
  const ok = all.filter(v => v === "trusted").length;
  return el("div.c2-board", { "data-from": "2" },
    el("p.c2-board-t", {}, el("strong", {}, `${ok} de ${all.length}`), " juízes confiáveis"),
    el("div.c2-agents", {}, ...AGENTS.map(a => el("article.c2-agent.toy", { style: { "--c": COLOR[a] } },
      el("h3.c2-tag", {}, t(`agents.${a}.name`)),
      ...["checkeval", "mcq"].map(s => {
        const v = J.status[a][s];
        return el("div.c2-row", { dataset: { s: MARK[v] } },
          el("span.c2-jname", {}, STYLE[s]), status(v),
          WHY[v] ? el("span.c2-why", {}, WHY[v]) : null);
      })))));
}

export default {
  id: "c2",
  label: "Juízes e calibração",
  steps: 3,
  css: "c2-judges.css",
  mount(root) {
    root.append(
      el("p.scene-kicker", {}, "Juízes e calibração"),
      el("h1.scene-title", {}, t("calib.title")),
      el("div.c2-top", {}, judgeCard(), calibration()),
      scoreboard());
    return step => { root.dataset.step = String(step); };
  },
};
