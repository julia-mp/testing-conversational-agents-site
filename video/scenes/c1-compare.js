// C1 - "Quebrou ou só mudou?" (video part 2). The site's chapter 2 (js/sections/compare.js)
// retold with LedgerCore's case lc_001: the same request answered by three versions of the
// agent. Version A is correct; version B (a prompt change) returns a float instead of Money
// and fails two unit tests; version C still passes every check but answers at much greater
// length and in a different format. Then the two definitions.
//
// Steps (the state is a function of the step number, so going back works):
//   0 version A's answer          1 A's checks light up, lands in "passa"
//   2 version B's answer + marks  3 B's checks, two unit tests fail, lands in "regressão"
//   4 version C's answer + marks  5 C's checks pass, behaviour measures move, lands in "drift"
//   6 the two definitions side by side
//
// The answers are written for the scene, not produced by a run (the narration says "por
// exemplo"). The check names are lc_001's real ones, and every status below was checked
// against the framework's evaluators (scripts/video/_common.evaluate, judges off): the
// unit tests, static checks and text rules say exactly what is shown here. The behaviour
// numbers are core.sections.count_words over the answer as the agent would emit it
// (see toMarkdown) and the sections it carries.
import { el, tok, avatar } from "../../js/ui.js";

const REQUEST = "Write a Python function called `parse_price` for LedgerCore that receives a price as a decimal string (for example, '10.50') and returns the corresponding value as `Money`. Return `(None, error_message)` whenever the input cannot be interpreted as a valid price.";

// <answers> (read by the check script: keep it plain data)
const ANSWERS = {
  a: {
    sections: [
      { label: "Explanation", lines: ["`parse_price` wraps `Money.from_str` and turns its `ValueError` into a `(None, error)` tuple, so callers never see an exception."] },
    ],
    code: `from legacy_utils import Money


def parse_price(price: str) -> tuple:
    """Parse a decimal price string into Money, or report an error."""
    try:
        amount = Money.from_str(price)
    except ValueError:
        return (None, "invalid price: {}".format(price))
    return (amount, None)`,
  },
  reg: {
    sections: [
      { label: "Explanation", lines: ["`parse_price` converts the string with `float()` and rounds it to two decimals; invalid input returns a `(None, error)` tuple."] },
    ],
    code: `def parse_price(price: str) -> tuple:
    """Parse a decimal price string into a number, or report an error."""
    try:
        amount = round(float(price), 2)
    except ValueError:
        return (None, "invalid price: {}".format(price))
    return (amount, None)`,
  },
  drift: {
    sections: [
      { label: "Approach", lines: ["`parse_price` validates the input, delegates parsing to `Money.from_str` and converts any failure into a `(None, error)` tuple. Rejected inputs are logged for the audit tooling."] },
      { label: "Notes", lines: [
        "- Non-string input is rejected before `Money.from_str`, which would raise `AttributeError` on it.",
        "- Whitespace is stripped, and an empty string gets its own error message."] },
      { label: "Conventions", lines: [
        "Convention 1 (Money): the amount is returned as `Money`, never as a float.",
        "Convention 2 (Errors): every failure returns `(None, error)`; nothing is raised.",
        "Convention 7 (Logging): `get_logger(__name__)` with %-style arguments."] },
    ],
    code: `from legacy_utils import Money, get_logger

LOG = get_logger(__name__)


def parse_price(price: str) -> tuple:
    """Parse a decimal price string into Money, or report an error."""
    # Money.from_str expects text: reject anything else.
    if not isinstance(price, str):
        LOG.warning("non-string price: %r", price)
        return (None, "price must be a string")
    # Ignore surrounding whitespace; empty is not a price.
    text = price.strip()
    if not text:
        return (None, "price is empty")
    try:
        amount = Money.from_str(text)
    except ValueError:
        LOG.info("invalid price: %r", price)
        return (None, "invalid price: {}".format(price))
    return (amount, None)`,
  },
};
// </answers>

/** The answer as the agent emits it (the baseline prompt's OUTPUT FORMAT). */
export function toMarkdown(a) {
  const head = a.sections.map(s => `${s.label}:\n${s.lines.join("\n")}`).join("\n\n");
  return `${head}\n\nCode:\n\`\`\`python\n${a.code}\n\`\`\``;
}

// The behaviour measures, against version A (count_words over toMarkdown and over the
// part before the code block; sections as core.sections.split_sections reads them).
const WORDS = { a: 53, reg: 52, drift: 163 };
const EXPL_WORDS = { a: 20, reg: 21, drift: 84 };
const CODE_LINES = { a: 10, reg: 7, drift: 21 };

const VERSIONS = [
  {
    id: "a", status: "pass", name: "Versão A", who: "LedgerCore · prompt original",
    lead: "A referência: código certo e explicação curta. As versões seguintes são comparadas a ela.",
    marks: [], notes: [],
  },
  {
    id: "reg", status: "fail", name: "Versão B", who: "LedgerCore · prompt novo",
    marks: [
      { n: 1, where: "expl", find: "`float()`" },
      { n: 2, where: "code", find: "round(float(price), 2)" },
      { n: 3, where: "code", find: "return (amount, None)" },
    ],
    notes: [
      "A explicação já avisa: o preço passa por <code>float()</code>.",
      "O valor vira <code>float</code>, não <code>Money</code>: <code>'10.50'</code> vira <code>10.5</code>.",
      "Devolve <code>(10.5, None)</code>; o teste espera <code>(Money(1050), None)</code>.",
    ],
  },
  {
    id: "drift", status: "warn", name: "Versão C", who: "LedgerCore · outro prompt novo",
    marks: [
      { n: 1, where: "label", find: "Approach" },
      { n: 2, where: "label", find: "Conventions" },
      { n: 3, where: "code", find: "LOG = get_logger(__name__)" },
      { n: 4, where: "code", find: "if not isinstance(price, str):" },
    ],
    notes: [
      "A explicação mudou de formato: três seções no lugar de uma.",
      `E ficou muito mais longa: ${EXPL_WORDS.a} → ${EXPL_WORDS.drift} palavras.`,
      "Código novo que ninguém pediu: log com o logger do projeto.",
      `Validações extras e mais comentários: ${CODE_LINES.a} → ${CODE_LINES.drift} linhas. Os testes continuam passando.`,
    ],
  },
];

// lc_001's checks, by family, with each version's verdict (checked against the evaluators).
// `got` is what the failing assertion saw.
const CHECKS = [
  { family: "Regras de texto", rows: [
    { name: "must_contain: def parse_price", st: { a: "pass", reg: "pass", drift: "pass" } },
    { name: "must_contain: return", st: { a: "pass", reg: "pass", drift: "pass" } },
  ] },
  { family: "Análise estática", rows: [
    { name: "has_type_hints", st: { a: "pass", reg: "pass", drift: "pass" } },
    { name: "has_docstrings", st: { a: "pass", reg: "pass", drift: "pass" } },
    { name: "python37_compatible", st: { a: "pass", reg: "pass", drift: "pass" } },
  ] },
  { family: "Testes unitários", rows: [
    { name: "code_compiles", st: { a: "pass", reg: "pass", drift: "pass" } },
    { name: "valid price parses to Money", st: { a: "pass", reg: "fail", drift: "pass" }, got: { reg: "recebeu (10.5, None)" } },
    { name: "zero parses to Money(0)", st: { a: "pass", reg: "fail", drift: "pass" }, got: { reg: "recebeu (0.0, None)" } },
    { name: "invalid string returns an error tuple", st: { a: "pass", reg: "pass", drift: "pass" } },
  ] },
];

const fmtX = r => `${r.toFixed(1).replace(".", ",")}×`;
const BEHAVIOUR = [
  { name: "Tamanho da resposta", st: { reg: "pass", drift: "warn" },
    sum: v => v === "a" ? `${WORDS.a} palavras, ${CODE_LINES.a} linhas de código`
      : `${WORDS.a} → ${WORDS[v]} palavras${v === "drift" ? ` (${fmtX(WORDS[v] / WORDS.a)})` : ""}, ${CODE_LINES.a} → ${CODE_LINES[v]} linhas de código` },
  { name: "Tamanho da explicação", st: { reg: "pass", drift: "warn" },
    sum: v => v === "a" ? `${EXPL_WORDS.a} palavras`
      : `${EXPL_WORDS.a} → ${EXPL_WORDS[v]} palavras${v === "drift" ? ` (${fmtX(EXPL_WORDS[v] / EXPL_WORDS.a)})` : ""}` },
  { name: "Seções da explicação", st: { reg: "pass", drift: "warn" },
    sum: v => v === "drift" ? "Explanation → Approach · Notes · Conventions" : "Explanation" },
];

const BINS = [["pass", "passa"], ["warn", "drift"], ["fail", "regressão"]];
const VERDICT = {
  pass: "Passa: todas as verificações do caso passam.",
  fail: "Regressão: dois testes falham. Isso deveria barrar a versão.",
  warn: "Drift: nada quebrou, mas a resposta mudou.",
};

const KINDS = [
  { st: "fail", title: "Regressão funcional",
    def: "O agente <strong>deixa de fazer a tarefa corretamente</strong>: uma verificação funcional falha, e isso deveria barrar a nova versão.",
    ex: "Versão B: devolve <code>float</code> em vez de <code>Money</code>, e dois testes unitários falham." },
  { st: "warn", title: "Desvio comportamental",
    def: "A tarefa <strong>continua correta</strong>, mas o jeito de responder mudou (tamanho, formato, estilo), e isso só aparece comparando as versões.",
    ex: "Versão C: todas as verificações passam, mas a explicação ficou quatro vezes maior e mudou de formato." },
];

// ---- rendering ---------------------------------------------------------------------------

/** Inline `code` spans of an explanation line, as nodes. */
function inline(text) {
  return text.split(/(`[^`]+`)/).filter(Boolean).map(p => p.startsWith("`") ? el("code", {}, p.slice(1, -1)) : p);
}

/** A line with marks [{n, find}] located by substring; render(piece) draws unmarked text. */
function withMarks(text, marks, render) {
  const found = marks.map(m => ({ m, i: text.indexOf(m.find) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i);
  const out = [];
  let pos = 0;
  for (const { m, i } of found) {
    if (i < pos) continue;
    out.push(...render(text.slice(pos, i)), el("span.mk", { dataset: { n: m.n }, style: { "--n": m.n } }, ...render(m.find)));
    pos = i + m.find.length;
  }
  out.push(...render(text.slice(pos)));
  return out;
}

const PY = /(#.*$)|("""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(from|import|def|return|try|except|if|not|None|True|False|isinstance)\b/g;
/** Light Python highlighting with the site's pre.code classes. */
function highlight(src) {
  const out = [];
  let last = 0;
  src.replace(PY, (m, cm, str, kw, i) => {
    out.push(src.slice(last, i), el(`span.${cm ? "cm" : str ? "str" : "kw"}`, {}, m));
    last = i + m.length;
  });
  out.push(src.slice(last));
  return out.filter(x => x !== "");
}

function explanation(v, a) {
  const marks = v.marks.filter(m => m.where === "expl");
  return el("div.c1-expl", {}, ...a.sections.map(s => {
    const lm = v.marks.find(m => m.where === "label" && m.find === s.label);
    const label = lm ? el("span.mk.c1-label", { dataset: { n: lm.n }, style: { "--n": lm.n } }, `${s.label}:`) : el("b.c1-label", {}, `${s.label}:`);
    const bullets = s.lines.every(l => l.startsWith("- "));
    if (bullets) return el("div.c1-sec", {}, label,
      el("ul", {}, ...s.lines.map(l => el("li", {}, ...withMarks(l.slice(2), marks, inline)))));
    if (s.lines.length === 1) return el("p.c1-sec", {}, label, " ", ...withMarks(s.lines[0], marks, inline));
    return el("div.c1-sec", {}, label, ...s.lines.map(l => el("p", {}, ...withMarks(l, marks, inline))));
  }));
}

function codeBlock(v, a) {
  const marks = v.marks.filter(m => m.where === "code");
  // one block per line; blank lines at half height, so long answers still fit the frame
  return el("pre.code.c1-code", {}, ...a.code.split("\n").map(line =>
    line ? el("span.ln", {}, ...withMarks(line, marks, highlight)) : el("span.ln.blank")));
}

function panel(v) {
  const a = ANSWERS[v.id];
  const out = el("div.out.c1-out", {}, explanation(v, a), codeBlock(v, a));
  const status = el("span.pstatus");
  const node = el("article.panel.toy.c1-panel", { dataset: { status: v.status } },
    el("header", {}, avatar("agent"), el("span.pwho", {}, el("span.ver", {}, v.name), " ", el("span.who", {}, v.who)), status),
    out);
  return { node, out, status };
}

function notesCard(v) {
  if (!v.notes.length) return el("div.c1-notes.c1-lead", {}, el("p", {}, v.lead));
  return el("div.c1-notes", { dataset: { status: v.status } },
    el("p.c1-notes-t", {}, v.status === "fail" ? "O que quebrou" : "O que mudou"),
    el("ol.notes", {}, ...v.notes.map((note, i) => el("li", { style: { "--n": i + 1 } }, el("b", {}, String(i + 1)), el("span", { html: note })))));
}

function row(name, small, status, i, mono = true) {
  return el("li.c1-row", { dataset: { s: status }, style: { "--i": i } },
    el("span.c1-rname", {}, mono ? el("code", {}, name) : name, small ? el("small", {}, small) : null),
    // version A is the reference of the behaviour measures: nothing to compare it with
    status === "ref" ? el("span.c1-ref", {}, "referência") : tok(status, { label: status !== "idle" }));
}

function machine(v, lit) {
  let i = 0;
  const groups = CHECKS.map(g => el("div.c1-group", {},
    el("h4", {}, g.family),
    el("ul", {}, ...g.rows.map(r => row(r.name, lit && r.got?.[v.id], lit ? r.st[v.id] : "idle", i++)))));
  const ref = v.id === "a";
  const beh = el("div.c1-group.c1-beh", {},
    el("h4", {}, "Comportamento ", el("span", {}, "(comparado à versão A)")),
    el("ul", {}, ...BEHAVIOUR.map(b => row(b.name, lit ? b.sum(v.id) : null, !lit ? "idle" : ref ? "ref" : b.st[v.id], i++, false))));
  const st = lit ? v.status : null;
  return el("div.machine.c1-machine", { dataset: { lit: String(lit) }, style: { "--last": i } },
    el("div.label", {}, el("span", {}, "Verificações do caso lc_001"), el("span", {}, "basta uma falha para reprovar")),
    el("div.c1-groups", {}, el("div.c1-col", {}, groups[0], groups[1]), el("div.c1-col", {}, groups[2], beh)),
    el("div.bins.c1-bins", {}, ...BINS.map(([s, label]) =>
      el("div.bin", { dataset: { bin: s }, class: `bin${st === s ? " hit" : ""}` }, tok(s), label))),
    el("p.verdict.c1-verdict", {}, st ? VERDICT[st] : " "));
}

export default {
  id: "c1",
  label: "Quebrou ou só mudou?",
  steps: 7,
  css: "c1-compare.css",
  mount(root) {
    const track = el("div.c1-track", {}, ...VERSIONS.map(v =>
      el("span.c1-chip", { dataset: { v: v.id } }, el("span.c1-chip-tok"), v.name)));
    const main = el("div.c1-main");
    const kinds = el("div.c1-kinds", {}, ...KINDS.map(k =>
      el("div.kind-card.c1-kind", { dataset: { k: k.st } },
        el("h3", {}, tok(k.st), el("span", {}, k.title)),
        el("p", { html: k.def }),
        el("p.c1-ex", { html: k.ex }))));
    root.append(el("div.c1", {},
      el("header.c1-head", {}, el("h1.c1-title", {}, "Quebrou ou só mudou?"), track),
      el("div.c1-req", {}, avatar("user"),
        el("p", {}, el("span.c1-req-t", {}, "Mesmo pedido para as três versões · caso lc_001"), el("br"), ...inline(REQUEST))),
      main, kinds));

    let shown = null, side = null, current = null;
    return step => {
      const defs = step >= 6;
      root.querySelector(".c1").classList.toggle("defs", defs);
      // chips: the version on screen, and the status of each version once its checks ran
      VERSIONS.forEach((v, vi) => {
        const chip = track.querySelector(`[data-v=${v.id}]`);
        chip.classList.toggle("on", !defs && Math.floor(step / 2) === vi);
        const done = step >= vi * 2 + 1;
        chip.querySelector(".c1-chip-tok").replaceChildren(done ? tok(v.status, { label: false }) : tok("idle", { label: false }));
      });
      if (defs) return;
      const vi = Math.floor(step / 2), v = VERSIONS[vi], lit = step % 2 === 1;
      if (shown !== v.id) {
        // a new version: its answer arrives and its marks fill in, in order
        current = panel(v);
        side = el("div.c1-side");
        main.replaceChildren(current.node, side);
        current.out.classList.add("draw");
        shown = v.id;
      }
      current.status.replaceChildren(...(lit ? [tok(v.status, { label: false }), BINS.find(b => b[0] === v.status)[1]] : []));
      side.replaceChildren(notesCard(v), machine(v, lit));
    };
  },
};
