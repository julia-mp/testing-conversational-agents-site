// Pieces used by several sections.
import { el, exploratoryBadge } from "../ui.js";
import { t } from "../i18n.js";

/** Headline + paragraphs, with optional soft-diff marks (located by substring). */
export function renderBrief(text, marks = []) {
  const frag = document.createDocumentFragment();
  const [head, ...rest] = text.trim().split("\n");
  const body = rest.join("\n").trim().split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, " "));
  const headMark = marks.find(m => m.find === head.trim());
  const h = el("h4", {}, ...(headMark ? [head] : markText(head, marks)));
  if (headMark) { h.classList.add("mk"); h.dataset.n = headMark.n; }
  frag.append(h);
  for (const p of body) frag.append(el("p", {}, ...markText(p, marks.filter(m => m !== headMark))));
  return frag;
}

function markText(text, marks) {
  const hits = marks.map(m => ({ m, i: text.indexOf(m.find) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i);
  const out = [];
  let pos = 0;
  for (const { m, i } of hits) {
    if (i < pos) continue;
    out.push(text.slice(pos, i));
    if (m.gone) out.push(el("span.gone", {}, m.gone));
    out.push(el("span.mk", { dataset: { n: m.n } }, m.find));
    pos = i + m.find.length;
  }
  out.push(text.slice(pos));
  return out;
}

/** Body word count against the budget (tick) and the hard limit (dashed tick). */
export function wordMeter(words, lim, tt = t) {
  const soft = lim.max_words, hard = lim.hard_max_words ?? soft;
  const scale = hard * 1.12;
  const pct = v => `${Math.min(100, (v / scale) * 100)}%`;
  const cls = words > hard ? "hard" : words > soft ? "over" : "";
  return el("div", {},
    el("div.wm-row", {}, el("span", {}, tt("hero.body_words", { n: words })),
      el("span", {}, tt("hero.budget", { soft, hard }))),
    el("div.meter", { role: "img", "aria-label": `${tt("hero.body_words", { n: words })}, ${tt("hero.budget", { soft, hard })}` },
      el("i", { class: cls, style: { width: pct(words) } }),
      el("span.tick", { style: { left: pct(soft) } }),
      lim.hard_max_words ? el("span.tick.hard", { style: { left: pct(hard) } }) : null));
}

/** One evaluator's status: any failed check -> fail; error -> error; warnings -> warn. */
export function evaluatorStatus(ev) {
  if (Object.values(ev.checks || {}).some(v => v === false)) return "fail";
  if (ev.error) return "error";
  if ((ev.warnings || []).length) return "warn";
  return "pass";
}

const JUDGE_STYLE = { CheckEvalJudge: "checkeval", MCQJudge: "mcq" };
/** "exploratory" badge for a judge whose calibration didn't make it trusted. */
export function judgeBadge(evaluator, agent, judges) {
  const style = JUDGE_STYLE[evaluator];
  if (!style || !judges) return null;
  const s = judges.status?.[agent]?.[style];
  if (s === "exploratory") return exploratoryBadge();
  if (s === "not_assessable") return el("span.badge.badge-na", {}, t("calib.status.not_assessable"));
  return null;
}

/** Brief with absolute-offset highlights (required facts). spans: [{start,end,n,title}] */
export function renderHighlighted(text, spans) {
  const frag = document.createDocumentFragment();
  // blocks: headline line, then paragraphs; keep absolute offsets
  const blocks = [];
  const re = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;     // runs of non-blank lines
  let m;
  while ((m = re.exec(text))) blocks.push({ s: m.index, e: m.index + m[0].length, str: m[0] });
  if (blocks.length && blocks[0].str.includes("\n")) {   // headline is the first line only
    const b = blocks[0], cut = b.str.indexOf("\n");
    blocks.splice(0, 1, { s: b.s, e: b.s + cut, str: b.str.slice(0, cut) },
                        { s: b.s + cut + 1, e: b.e, str: b.str.slice(cut + 1) });
  }
  blocks.forEach((b, bi) => {
    const node = el(bi === 0 ? "h4" : "p");
    let pos = b.s;
    for (const sp of spans.filter(x => x.start >= b.s && x.end <= b.e).sort((x, y) => x.start - y.start)) {
      if (sp.start < pos) continue;
      node.append(text.slice(pos, sp.start).replace(/\n/g, " "));
      node.append(el("mark.fact", { title: sp.title }, text.slice(sp.start, sp.end), el("sup", {}, String(sp.n))));
      pos = sp.end;
    }
    node.append(text.slice(pos, b.e).replace(/\n/g, " "));
    frag.append(node);
  });
  return frag;
}

/** One-line, human summary of a Nimbus tool result. */
export function resultSummary(name, result) {
  if (result && typeof result === "object" && "error" in result) return t("tool_result.error", { e: result.error });
  const r = result || {};
  switch (name) {
    case "query_metrics": {
      const s = r.summary || {};
      if (!r.series?.length) return t("tool_result.no_points", { s: r.service });
      const onset = r.series.find(p => p.error_rate > (s.window_start_error_rate ?? 0) + 0.1);
      return t("tool_result.metrics", { s: r.service, a: pct(s.window_start_error_rate), b: pct(s.peak_error_rate) }) +
        (onset ? t("tool_result.jump", { at: hhmm(onset.ts) }) : t("tool_result.flat"));
    }
    case "search_logs": {
      const es = r.entries || [];
      const err = es.find(e => e.level === "ERROR");
      return t("tool_result.logs", { s: r.service, n: es.length }) + (err ? `; ${hhmm(err.ts)} “${err.message}”` : es.length ? t("tool_result.no_errors") : "");
    }
    case "get_deployments": {
      const ds = r.deployments || [];
      return ds.length ? ds.map(d => t("tool_result.deploy", { id: d.deploy_id, at: hhmm(d.ts), s: d.service, what: d.summary })).join("; ") : t("tool_result.no_deploys", { s: r.service });
    }
    case "get_service_dependencies":
      return t("tool_result.depends", { s: r.service, on: (r.upstream || []).join(", ") || t("tool_result.nothing") });
    case "list_incidents":
      return (r.incidents || []).map(i => `${i.incident_id}: ${i.symptom}`).join("; ");
    case "get_incident":
      return `${r.incident_id}: ${r.symptom}`;
    case "list_services":
      return (r.services || []).join(", ");
    default:
      return JSON.stringify(r).slice(0, 120);
  }
}
const pct = v => (v == null ? "?" : `${Math.round(v * 100)}%`);
const hhmm = ts => (ts || "").slice(11, 16);

/** Call as text: name(arg=value, …) */
export function callText(c) {
  const args = Object.entries(c.arguments || {}).map(([k, v]) =>
    `${k}=${Array.isArray(v) ? `[${v.join(", ")}]` : v}`);
  return `${c.name}(${args.join(", ")})`;
}

/** Very small Python highlighter: escapes first, then wraps keywords/strings/comments. */
export function highlightPython(src) {
  const esc = src.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/(#[^\n]*)|("""[\s\S]*?"""|"[^"\n]*"|'[^'\n]*')|\b(def|return|if|not|or|and|in|for|from|import|None|True|False|is|class|else|elif|raise)\b/g,
    (m, c, s, k) => c ? `<span class="cm">${c}</span>` : s ? `<span class="str">${s}</span>` : `<span class="kw">${k}</span>`);
}
