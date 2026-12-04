// Chapter 4 (calibration): how a judge is checked against people, in one
// paragraph. The counts are each agent's real annotation set (judges.json):
// sets[agent] = [responses used to tune, responses held back].
import { load } from "../data.js";
import { t } from "../i18n.js";
import { el } from "../ui.js";

export async function mount(host) {
  const j = await load("judges");
  host.append(el("p", { html: t("calib.how", {
    people: j.annotators,
    lc: j.sets.ledgercore[0], ii: j.sets.incident_investigator[0], pr: j.sets.prisma[0],
  }) }));
}
