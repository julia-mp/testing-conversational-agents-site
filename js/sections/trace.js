import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, tok, mark, seg } from "../ui.js";
import { warningLabel } from "../checks.js";
import { evaluate, onState, state } from "../py/client.js";
import { resultSummary } from "./shared.js";

const QUERIES = ["", "error", "TaxCalculator", "timeout"];
const ARGS = {                       // default arguments when a tool is picked
  query_metrics: s => ({ service: s }),
  search_logs: s => ({ service: s }),
  get_deployments: s => ({ service: [s] }),
  get_service_dependencies: s => ({ service: s }),
  list_incidents: () => ({}),
  get_incident: () => ({ incident_id: "INC-301" }),
};
const REQ_IDS = ["tool_required:query_metrics#1", "tool_required:get_deployments", "tool_required:search_logs", "tool_required:query_metrics#2"];

export async function mount(host) {
  const pg = (await load("playground")).trace;
  let calls = clone(pg.presets.minimal.calls);
  let last = null, ticket = 0;

  // ---------- left: the editable trace
  const list = el("ol.trace");
  const presets = seg(t("play.trace_presets"), [
    { value: "minimal", label: t("play.preset_minimal") },
    { value: "real", label: t("play.preset_real", { model: pg.presets.real.model }) },
    { value: "empty", label: t("play.preset_empty") },
  ], "minimal", v => { calls = v === "empty" ? [] : clone(pg.presets[v].calls); changed(); });
  presets.classList.add("seg-sm");
  const add = el("button.btn", { type: "button", onclick: () => {
    calls.push({ name: "get_service_dependencies", arguments: { service: "checkout" } }); changed();
    list.querySelector("li:last-child select")?.focus();
  } }, "+ ", t("play.trace_add"));
  const left = el("div.play-left.toy", {},
    el("div.ctl", {}, el("span", {}, t("play.trace_presets")), presets), list, el("div.btnrow", {}, add));

  // ---------- right: the evaluator
  const reqs = el("ul.reqs");
  const warns = el("ul.reqs");
  const bins = el("div.bins", {}, ...["pass", "warn", "fail"].map(s =>
    el("div.bin", { dataset: { bin: s } }, tok(s), t(`common.${s}`))));
  const verdict = el("p.verdict", { "aria-live": "polite" });
  const right = el("div.play-right", {}, el("div.machine", {},
    el("div.label", {}, el("span", {}, t("framework.ev.ToolCallEvaluator.name")), el("code", {}, "expected_tool_calls")),
    el("div", {}, el("p.listhead", { style: { marginTop: 0 } }, t("play.trace_required")), reqs, warns), bins, verdict));

  host.append(el("div.play", {}, left, right),
    el("p.listhead", {}, t("play.trace_tries")),
    el("ul.tries", {}, ...t("play.tries").map(s => el("li", { html: s }))));

  function rowFor(c, i) {
    const n = i + 1;
    const service = Array.isArray(c.arguments.service)
      ? (c.arguments.service.length > 1 ? "both" : c.arguments.service[0]) : c.arguments.service;
    const fields = el("div.fields", {},
      select(t("play.trace_tool", { n }), pg.tools.map(x => [x, x]), c.name, v => {
        calls[i] = { name: v, arguments: ARGS[v](service && service !== "both" ? service : "checkout") }; changed();
      }));
    if ("service" in c.arguments) {
      const opts = pg.services.map(s => [s, s]);
      if (c.name === "get_deployments") opts.push(["both", t("play.trace_both")]);
      fields.append(select(t("play.trace_service", { n }), opts, service, v => {
        const svc = v === "both" ? pg.services.slice() : v;
        calls[i].arguments.service = c.name === "get_deployments" ? (Array.isArray(svc) ? svc : [svc]) : svc;
        changed();
      }));
    }
    if (c.name === "search_logs") {
      fields.append(select(t("play.trace_query", { n }), QUERIES.map(q => [q, q ? `query="${q}"` : t("play.trace_query_none")]),
        c.arguments.query || "", v => { if (v) calls[i].arguments.query = v; else delete calls[i].arguments.query; changed(); }));
    }
    const window = ["start", "end"].filter(k => k in c.arguments).map(k => c.arguments[k].slice(11, 16)).join("–");
    if (window) fields.append(el("code", { style: { fontSize: ".75rem", color: "var(--muted)" } }, window));
    const res = el("div.res", { dataset: { i } });
    const moves = el("div.moves", {},
      iconBtn("↑", t("play.trace_up", { n }), i === 0, () => { [calls[i - 1], calls[i]] = [calls[i], calls[i - 1]]; changed(); }),
      iconBtn("↓", t("play.trace_down", { n }), i === calls.length - 1, () => { [calls[i + 1], calls[i]] = [calls[i], calls[i + 1]]; changed(); }),
      iconBtn("✕", t("play.trace_remove", { n }), false, () => { calls.splice(i, 1); changed(); }));
    return el("li.trace-row", {}, el("span.n", {}, String(n)), fields, moves, res);
  }

  function drawRows() {
    list.replaceChildren(...(calls.length ? calls.map(rowFor) : [el("li.trace-empty", {}, t("play.trace_empty"))]));
  }

  function drawVerdict(r) {
    const pendingNow = !r;
    const checks = r?.evaluators?.[0]?.checks || {};
    reqs.replaceChildren(...REQ_IDS.map(id => el("li", { class: pendingNow ? "pending" : "" },
      pendingNow ? el("i.tok", { "data-s": "idle", "aria-hidden": "true" }) : mark(checks[id] !== false),
      el("span", {}, t(`play.req.${id}`)))));
    warns.replaceChildren(...(r?.warnings || []).map(w => el("li.warnline", {}, mark("warn"), warningLabel(w))));
    bins.querySelectorAll(".bin").forEach(b => b.classList.toggle("hit", !!r && b.dataset.bin === r.status));
    verdict.textContent = r ? t(`play.verdict.${r.status}`) : "";
    // per-row tool results + required/extra tags
    list.querySelectorAll(".trace-row").forEach((row, i) => {
      const cell = row.querySelector(".res");
      if (!r) { cell.textContent = ""; row.classList.remove("extra"); return; }
      const required = r.required_indices.includes(i);
      row.classList.toggle("extra", !required);
      cell.replaceChildren(required ? "" : el("span.tag", {}, t("agents.incident_investigator.extra")),
        resultSummary(calls[i].name, r.results[i]));
    });
  }

  async function changed() {
    const focused = list.contains(document.activeElement) ? document.activeElement.getAttribute("aria-label") : null;
    drawRows();
    if (focused) [...list.querySelectorAll("[aria-label]")].find(n => n.getAttribute("aria-label") === focused && !n.disabled)?.focus();
    if (state.step !== "ready") drawVerdict(null);
    const mine = ++ticket;
    try {
      const r = await evaluate("trace", { calls });
      if (mine !== ticket) return;      // a newer edit superseded this one
      last = r;
      drawVerdict(r);
    } catch (err) {
      console.error(err);
    }
  }
  drawRows(); drawVerdict(null);
  onState(s => { if (s.step === "ready" && !last) changed(); });
}

function select(label, options, value, onChange) {
  const s = el("select", { "aria-label": label, onchange: e => onChange(e.target.value) },
    ...options.map(([v, text]) => el("option", { value: v, selected: v === value ? "" : null }, text)));
  return s;
}
function iconBtn(text, label, disabled, onclick) {
  return el("button.btn.btn-icon", { type: "button", "aria-label": label, title: label, disabled: disabled || null, onclick }, text);
}
const clone = x => JSON.parse(JSON.stringify(x));
