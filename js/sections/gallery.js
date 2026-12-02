import { load } from "../data.js";
import { t } from "../i18n.js";
import { el } from "../ui.js";

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };

export async function mount(host) {
  const data = await load("evaluators");
  const cards = data.evaluators.map(e => el("article.ev-card.toy", {},
    el("h4", {}, t(`framework.ev.${e.id}.name`)),
    el("code.cls", {}, e.id),
    el("p", { html: t(`framework.ev.${e.id}.what`) }),
    el("div.agents-use", {}, ...AGENTS.filter(a => e.cases_per_agent[a] > 0).map(a =>
      el("span.chip", { style: { "--c": COLOR[a] } }, el("i"), t(`agents.${a}.name`)))),
    el("div.tags", {},
      el("span.tag", {}, el("code", {}, e.block)),
      el("span", { class: `tag ${e.kind === "judge" ? "judge" : ""}` }, e.kind === "judge" ? t("framework.gallery_judge") : t("framework.gallery_det")),
      e.gates ? el("span.tag", {}, t("framework.gallery_gates")) : null,
      e.warns ? el("span.tag", {}, t("framework.gallery_warns")) : null)));

  // evaluator x agent matrix: count of cases, shaded by share (one hue)
  const head = el("tr", {}, el("th", { scope: "col" }, t("framework.matrix_evaluator")),
    ...AGENTS.map(a => el("th", { scope: "col" }, `${t(`agents.${a}.name`)} (${data.n_cases[a]})`)));
  const rows = data.evaluators.map(e => el("tr", {},
    el("th", { scope: "row" }, t(`framework.ev.${e.id}.name`)),
    ...AGENTS.map(a => {
      const n = e.cases_per_agent[a], total = data.n_cases[a], share = n / total;
      return el("td", { class: n ? "" : "zero",
        style: { background: n ? `color-mix(in srgb, var(--primary) ${Math.round(8 + share * 30)}%, transparent)` : "transparent" } },
        n ? t("framework.matrix_of", { n, total }) : "–",
        n ? el("span.bar", { style: { width: `${Math.max(6, share * 100)}%` }, "aria-hidden": "true" }) : null);
    })));
  host.append(el("div.gallery", {}, cards),
    el("div.matrix-wrap", {}, el("table.matrix", {},
      el("caption", {}, t("framework.matrix_caption")), el("thead", {}, head), el("tbody", {}, rows))));
}
