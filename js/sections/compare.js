// Chapter 2: one reply panel that changes as you scroll. Version A (the team's
// reference) becomes the first new version (a regression), then the second (drift).
// Each step on the left runs its own checks when it reaches the middle of the
// screen; the panel on the right (sticky) shows that step's reply with its marks.
// Below 900px there is no sticky panel: each step shows its own reply instead.
// Then the names for the two outcomes. Every string and status comes from i18n
// (`story`, `compare`): the example is made up, so nothing is loaded from data/.
import { t } from "../i18n.js";
import { el, tok, sequence, avatar, reduceMotion } from "../ui.js";
import { renderReply, countWords } from "./story.js";

const GATES = ["say", "notsay", "length", "format", "judge"];
const KINDS = [["regression", "reg"], ["drift", "drift"]];
const fold = st => { const all = Object.values(st); return all.includes("fail") ? "fail" : all.includes("warn") ? "warn" : "pass"; };

export function mount(host) {
  const s = t("story");
  const lim = { budget: s.budget, hard: s.hard };
  const versions = [
    { v: "reference", label: t("compare.version_a"), who: t("compare.a_who"), text: s.reference, marks: [], notes: [], lead: t("compare.a_note") },
    ...KINDS.map(([v]) => ({ v, label: t(`compare.names.${v}`), ...s.versions[v] })),
  ].map(x => ({ ...x, statuses: t(`compare.gate_status.${x.v}`), words: countWords(x.text) }))
   .map(x => ({ ...x, status: fold(x.statuses) }));

  // the sticky panel: built once, its contents swapped per step
  const stage = replyPanel(s, lim);
  const dots = el("div.stage-dots", { role: "group", "aria-label": t("compare.steps_label") });
  const owns = [];
  const steps = versions.map((x, i) => {
    const list = x.notes.length ? el("ol.notes", {}, ...x.notes.map((note, n) => el("li", { tabindex: "0", dataset: { n: n + 1 } },
      el("b", {}, String(n + 1)),
      el("span", { html: note.replace(/\{(\w+)\}/g, (m, k) => ({ words: x.words, ...lim })[k] ?? m) })))) : null;
    const own = replyPanel(s, lim);
    own.set(x);
    owns.push(own);
    const step = el("div.vstep", { dataset: { status: x.status, i } },
      el("h3.step-t", {}, tok(x.status, { label: false }), el("span", {}, x.label)),
      x.lead ? el("p.step-lead", {}, x.lead) : null,
      el("div.step-reply", {}, own.node),
      list,
      machine(x));
    dots.append(el("button", { type: "button", "aria-label": x.label, title: x.label,
      onclick: () => step.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" }) },
      tok(x.status, { label: false })));
    return step;
  });

  let active = -1;
  const activate = i => {
    if (i === active) return;
    active = i;
    stage.set(versions[i]);
    owns[i].draw();   // phones: the step's own reply draws its marks when the step arrives
    steps.forEach((st, j) => st.classList.toggle("active", i === j));
    [...dots.children].forEach((d, j) => d.setAttribute("aria-current", String(i === j)));
  };

  // a note lights its mark in the reply (the sticky one and the step's own), and a mark its note
  const light = (i, n) => {
    host.querySelectorAll(".notes li.on, .mk.on").forEach(x => x.classList.remove("on"));
    if (n == null) return;
    steps[i].querySelector(`.notes li[data-n="${n}"]`)?.classList.add("on");
    const panels = [owns[i].node, ...(i === active ? [stage.node] : [])];
    panels.forEach(p => p.querySelector(`.mk[data-n="${n}"]`)?.classList.add("on"));
  };
  steps.forEach((st, i) => st.querySelectorAll(".notes li").forEach(li => {
    const on = () => light(i, li.dataset.n), off = () => light();
    li.addEventListener("mouseenter", on); li.addEventListener("focus", on);
    li.addEventListener("mouseleave", off); li.addEventListener("blur", off);
  }));
  // marks are re-rendered on every swap, so listen on the panels and read the mark under the pointer
  const markLink = (panel, which) => {
    panel.addEventListener("mouseover", e => { const m = e.target.closest(".mk"); if (m) light(which(), m.dataset.n); });
    panel.addEventListener("mouseout", e => { if (e.target.closest(".mk")) light(); });
  };
  markLink(stage.node, () => active);
  owns.forEach((o, i) => markLink(o.node, () => i));
  activate(0);
  if ("IntersectionObserver" in window) {
    // a step is active while it crosses the middle band of the screen
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) activate(+e.target.dataset.i);
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(st => io.observe(st));
  }

  const named = el("div.kinds", {}, ...KINDS.map(([v, key]) => {
    const st = fold(t(`compare.gate_status.${v}`));
    return el("div.kind-card", { dataset: { k: st } },
      el("h3", {}, tok(st, { label: false }), el("span", {}, t(`compare.${key}_t`))),
      el("p", { html: t(`compare.${key}`) }));
  }));

  host.append(
    el("p.same-req", {}, el("span", {}, t("compare.same_req")), " ", el("q", {}, s.request)),
    el("div.scrolly", {},
      el("div.vsteps", {}, ...steps),
      el("div.stage", {}, dots, stage.node)),
    named);
}

/** A reply panel whose contents can be swapped: set(version). */
function replyPanel(s, lim) {
  const name = el("span.ver"), who = el("span.who"), status = el("span.pstatus");
  const out = el("div.out", { tabindex: "0" });
  const m = meter(lim);
  const node = el("article.panel.toy", { style: { "--c": "var(--primary)" } },
    el("header", {}, avatar("agent"), el("span.pwho", {}, name, who), status),
    out, el("div.wc", {}, m.node));
  let first = true, pending = 0;
  // the marks fill in one after another (CSS staggers them by their number)
  const draw = () => {
    if (!out.querySelector(".mk")) return;
    out.classList.remove("draw"); void out.offsetWidth; out.classList.add("draw");
  };
  const set = x => {
    const fill = () => {
      name.textContent = x.label;
      who.textContent = `${s.agent}, ${x.who}`;
      status.replaceChildren(tok(x.status, { label: false }), t(`common.${x.status}`));
      out.setAttribute("aria-label", x.label);
      out.replaceChildren(renderReply(x.text, { marks: x.marks }));
      out.querySelectorAll(".mk").forEach(m => m.style.setProperty("--n", m.dataset.n));
      m.set(x.words);
      node.dataset.status = x.status;
    };
    if (first || reduceMotion()) { const was = first; first = false; fill(); if (!was) draw(); return; }
    // scrolling fast past several steps: only the last one is shown, after a single fade
    clearTimeout(pending);
    node.classList.add("swap");
    pending = setTimeout(() => { fill(); node.classList.remove("swap"); draw(); }, 160);
  };
  return { node, set, draw };
}

/** One version's checks: the five gates light up in turn, then the bin it lands in. */
function machine(x) {
  const gates = el("div.gates", {}, ...GATES.map(g => el("div.gate", { dataset: { g } },
    el("div.gtop", {}, el("span.gname", {}, t(`compare.gate.${g}`)), tok("idle", { label: false })),
    el("small", {}, " "))));
  const bins = el("div.bins", {}, ...["pass", "warn", "fail"].map(st =>
    el("div.bin", { dataset: { bin: st } }, tok(st), t(`common.${st}`))));
  const verdict = el("p.verdict", { "aria-live": "polite" });
  const box = el("div.machine.side", {},
    el("div.label", {}, el("span", {}, t("compare.machine_label")), el("span", {}, t("compare.precedence"))),
    gates, bins, verdict);

  const steps = GATES.map(g => () => {
    const node = gates.querySelector(`[data-g=${g}]`);
    node.querySelector(".tok").replaceWith(tok(x.statuses[g]));
    node.querySelector("small").textContent = t(`compare.gate_summary.${x.v}.${g}`, { words: x.words });
    node.classList.add("lit");
    setTimeout(() => node.classList.remove("lit"), 300);
  });
  steps.push(() => {
    bins.querySelector(`[data-bin=${x.status}]`)?.classList.add("hit");
    verdict.textContent = t(`compare.verdict.${x.status}`);
  });
  // runs once, when it comes into view (sequence() skips the delay under reduced motion)
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      sequence(steps);
    }, { threshold: 0.45 });
    io.observe(box);
  } else steps.forEach(f => f());
  return box;
}

/** Word count against the budget (tick) and the hard limit (dashed tick); set(words) moves the bar. */
function meter({ budget, hard }) {
  const scale = hard * 1.12;
  const pct = v => `${Math.min(100, (v / scale) * 100)}%`;
  const count = el("span"), bar = el("i"), track = el("div.meter", { role: "img" }, bar,
    el("span.tick", { style: { left: pct(budget) } }), el("span.tick.hard", { style: { left: pct(hard) } }));
  const node = el("div", {},
    el("div.wm-row", {}, count,
      el("span.tlabel", { style: { left: pct(budget) } }, t("compare.meter_budget", { budget })),
      el("span.tlabel.hard", { style: { left: pct(hard) } }, t("compare.meter_hard", { hard }))),
    track);
  const set = words => {
    count.textContent = t("common.words", { n: words });
    bar.className = words > hard ? "hard" : words > budget ? "over" : "";
    bar.style.width = pct(words);
    track.setAttribute("aria-label", `${t("common.words", { n: words })}, ${t("compare.meter", { budget, hard })}`);
  };
  return { node, set };
}
