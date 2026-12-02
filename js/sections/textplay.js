import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, tok, mark } from "../ui.js";
import { checkLabel, warningLabel } from "../checks.js";
import { evaluate, onState, state } from "../py/client.js";
import { evaluatorStatus, wordMeter } from "./shared.js";

const MAX_PASSED = 3;

export async function mount(host) {
  const [pg, hero] = await Promise.all([load("playground"), load("hero")]);
  const start = pg.text.start.response;
  const lim = hero.length;
  let ticket = 0, timer = null, last = null;

  const area = el("textarea.brief-edit", { id: "brief-edit", spellcheck: "true" });
  area.value = start;
  const reset = el("button.btn", { type: "button", onclick: () => { area.value = start; run(); } }, t("play.text_reset"));
  const meters = el("div.text-meters");
  const gates = el("div.textev");
  const bins = el("div.bins", {}, ...["pass", "warn", "fail"].map(s =>
    el("div.bin", { dataset: { bin: s } }, tok(s), t(`common.${s}`))));
  const verdict = el("p.verdict", { "aria-live": "polite" });

  host.append(el("div.play", {},
    el("div.play-left.toy", {},
      el("label", { for: "brief-edit", style: { fontWeight: 700, fontSize: ".88rem", display: "block", marginBottom: ".5rem" } }, t("play.text_label")),
      area, meters, el("div.btnrow", {}, reset)),
    el("div.play-right", {}, el("div.machine", {},
      el("div.label", {}, el("span", {}, `Prisma · ${pg.text.case_id}`), el("span", {}, t("hero.precedence"))),
      gates, bins, verdict))),
    el("p.listhead", {}, t("play.trace_tries")),
    el("ul.tries", {}, ...t("play.text_tries").map(s => el("li", { html: s }))));

  function draw(r) {
    if (!r) {
      gates.classList.add("pending");
      if (!last) gates.replaceChildren(el("p.note", {}, t("play.loading")));
      bins.querySelectorAll(".bin").forEach(b => b.classList.remove("hit"));
      verdict.textContent = "";
      return;
    }
    gates.classList.remove("pending");
    meters.replaceChildren(
      el("div", {}, `${t("agents.prisma.headline")}: ${t("common.words_of", { n: r.words.headline, max: lim.headline.max_words })}`),
      wordMeter(r.words.body, lim.body, t));
    gates.replaceChildren(...r.evaluators.filter(e => e.ran).map(ev => {
      const s = evaluatorStatus(ev);
      const passed = Object.entries(ev.checks || {}).filter(([, v]) => v);
      const lines = [
        ...Object.entries(ev.checks || {}).filter(([, v]) => !v).map(([id]) => el("li", {}, mark(false), checkLabel(id))),
        ...(ev.warnings || []).map(w => el("li", {}, mark("warn"), warningLabel(w))),
        ...passed.slice(0, MAX_PASSED).map(([id]) => el("li", {}, mark(true), checkLabel(id))),
        ev.error ? el("li", {}, mark("error"), ev.error) : null,
      ];
      if (passed.length > MAX_PASSED) lines.push(el("li.collapsed-checks", {}, t("framework.walk_more", { n: passed.length - MAX_PASSED })));
      return el("div.wgate.on", {}, el("header", {}, t(`framework.ev.${ev.evaluator}.name`), tok(s)), el("ul.checklist", {}, lines));
    }));
    bins.querySelectorAll(".bin").forEach(b => b.classList.toggle("hit", b.dataset.bin === r.status));
    verdict.textContent = t(`framework.walk_verdict.${r.status}`);
  }

  async function run() {
    const mine = ++ticket;
    if (state.step !== "ready") draw(null);
    try {
      const r = await evaluate("text", { text: area.value });
      if (mine === ticket) { last = r; draw(r); }
    } catch (err) { console.error(err); }
  }
  area.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 220); });
  draw(null);
  onState(s => { if (s.step === "ready" && !last) run(); });
}
