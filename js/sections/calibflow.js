// Chapter 4 (calibration): how a judge is checked against people, in three
// flat panels. Step 2 carries each agent's real annotation set (judges.json).
import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, avatar } from "../ui.js";

const AGENTS = ["ledgercore", "incident_investigator", "prisma"];
const COLOR = { ledgercore: "var(--ledger)", incident_investigator: "var(--incident)", prisma: "var(--prisma)" };

export async function mount(host) {
  const j = await load("judges");
  const f = k => t(`calib.flow.${k}`);
  const step = (n, title, ...body) => el("section.cal-step", {},
    el("h4", {}, el("span.cal-n", { "aria-hidden": "true" }, String(n)), title), ...body);
  const arrow = () => el("span.cal-arrow", { "aria-hidden": "true" }, "→");

  const readers = el("div.cal-readers", { "aria-hidden": "true" },
    ...Array.from({ length: j.annotators }, () => avatar("user", { small: true })),
    el("span.cal-and", {}, f("and")), avatar("agent", { small: true }),
    el("span.cal-stack", {}, el("i"), el("i"), el("i")));

  // one box cut in two; each agent's counts sit under the half they went to
  const split = el("div.cal-split", {},
    el("span", { "aria-hidden": "true" }),   // top-left corner, above the names
    el("div.cal-half", {}, el("b", {}, f("tune_t")), f("tune")),
    el("div.cal-half.held", {}, el("b", {}, f("held_t")), f("held")),
    ...AGENTS.flatMap(a => [
      el("span.cal-agent", { style: { "--c": COLOR[a] } }, el("i", { "aria-hidden": "true" }), t(`agents.${a}.name`)),
      el("span.cal-num", { "aria-label": t("calib.flow.tune_n", { n: j.sets[a][0] }) }, String(j.sets[a][0])),
      el("span.cal-num", { "aria-label": t("calib.flow.held_n", { n: j.sets[a][1] }) }, String(j.sets[a][1])),
    ]));

  const bar = (cls, label, w) => el(`div.cal-bar${cls}`, {}, el("span", {}, label), el("span.cal-track", { style: { "--w": w } }));

  host.append(el("div.cal-flow", {},
    step(1, f("s1_t"), readers, el("p", {}, f("s1"))),
    arrow(),
    step(2, f("s2_t"), split),
    arrow(),
    step(3, f("s3_t"),
      el("div.cal-bars", { "aria-hidden": "true" }, bar(".judge", f("bar_judge"), "74%"), bar("", f("bar_person"), "66%")),
      el("p.cal-rule", { html: f("rule") }),
      el("p", {}, f("bars_note")))));
}
