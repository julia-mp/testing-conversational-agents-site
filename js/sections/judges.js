// Chapter 4 (calibration): how each of the six judges came out of it, one card
// per agent, each judge with its status and the reason behind it.
import { load } from "../data.js";
import { t } from "../i18n.js";
import { el } from "../ui.js";

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };
const MARK = { trusted: "", exploratory: ".explo", not_assessable: ".na" };

const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
const status = v => el(`span.cal-status${MARK[v]}`, {}, el("i", { "aria-hidden": "true" }), cap(t(`calib.status.${v}`)));

export async function mount(host) {
  const j = await load("judges");
  const cards = el("div.cal-cards", {}, ...AGENTS.map(a => el("article.cal-card", { style: { "--c": COLOR[a] }, dataset: { agent: a } },
    el("h5.agent-tag", { style: { "--c": COLOR[a] } }, t(`agents.${a}.name`)),
    ...["checkeval", "mcq"].map(s => el("div.cal-judge", {},
      el("span.cal-jname", {}, t(`calib.style.${s}`)), status(j.status[a][s]),
      el("p", {}, t(`calib.reason.${a}.${s}`)))))));
  const key = el("ul.cal-key", {}, ...Object.keys(MARK).map(k => el("li", {}, status(k), t(`calib.status_note.${k}`))));
  host.append(cards, key, el("p.note", {}, t("calib.pairwise_note")));
}
