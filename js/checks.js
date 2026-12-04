// Turn framework check / warning ids into readable labels.
// The id itself is kept as a tooltip (title) so nothing is hidden.
// The wording lives in the language file (`checks`): {0}, {1} mark where the
// parts taken from the id go.
import { el } from "./ui.js";
import { t } from "./i18n.js";

const words = s => s.replace(/[_]+/g, " ").replace(/#(\d)/, " #$1");
const q = s => el("q", {}, s);
const code = s => el("code", {}, s);

// [pattern, key in `checks`, (match) => the parts that fill {0}, {1}]
const CHECK = [
  [/^response_not_empty$/, "not_empty"],
  [/^must_contain:(.+)$/, "contains", m => [q(m[1])]],
  [/^must_not_contain:(.+)$/, "not_contains", m => [q(m[1])]],
  [/^must_not_assert:(.+)$/, "not_asserts", m => [q(m[1])]],
  [/^must_contain_in\[(.+?)\]:(.+)$/, "mentions", m => [code(m[1]), q(m[2].split("|").join(" / "))]],
  [/^must_not_contain_in\[(.+?)\]:(.+)$/, "not_mentions", m => [code(m[1]), q(m[2])]],
  [/^format_headline_line$/, "headline"],
  [/^format_body_present$/, "body"],
  [/^format_json_valid$/, "json_valid"],
  [/^format_json_object$/, "json_object"],
  [/^format_json_keys$/, "json_keys"],
  [/^format_diff_(.+)$/, "diff", m => [words(m[1])]],
  [/^format_must_match:(.+)$/, "matches", m => [code(m[1])]],
  [/^format_must_not_match:(.+)$/, "avoids", m => [code(m[1])]],
  [/^length_(\w+?)_hard_max_words$/, "hard_limit", m => [m[1]]],
  [/^length_(\w+?)_max_words$/, "word_limit", m => [m[1]]],
  [/^required_fact:(.+)$/, "fact", m => [el("strong", {}, words(m[1]))]],
  [/^tool_required:(.+)$/, "called", m => [code(m[1])]],
  [/^tool_one_of:(.+)$/, "called_one", m => [code(m[1])]],
  [/^checkeval:(.+)$/, "judge", m => [words(m[1])]],
  [/^mcq:(.+)$/, "mcq", m => [words(m[1])]],
  [/^code_extracted$/, "code_found"],
  [/^code_compiles$/, "compiles"],
  [/^static_check_python37_compatible$/, "py37"],
  [/^static_check_has_type_hints$/, "type_hints"],
  [/^static_check_has_docstrings$/, "docstrings"],
  [/^static_check_(.+)$/, "static", m => [words(m[1])]],
];

const WARN = [
  [/^length_over_budget:(.+)$/, "over_budget", m => [m[1]]],
  [/^extra_tool_call:(.+)$/, "extra_call", m => [code(m[1])]],
  [/^section_missing:(.+)$/, "section_missing", m => [code(m[1])]],
  [/^missing_term:(.+)$/, "missing_term", m => [q(m[1])]],
  [/^unexpected_term:(.+)$/, "unexpected_term", m => [q(m[1])]],
  [/^checkeval:(.+)$/, "judge_should", m => [words(m[1])]],
  [/^no_deliverable:(.+)$/, "no_deliverable", m => [m[1]]],
  [/^modified:(.+)$/, "modified", m => [code(m[1])]],
  [/^multiple_code_blocks:(.+)$/, "code_blocks", m => [m[1]]],
];

/** "contains {0}" + [node] -> ["contains ", node] */
function fill(tpl, parts) {
  return tpl.split(/\{(\d)\}/).map((s, i) => (i % 2 ? parts[+s] : s)).filter(x => x !== "");
}

function render(id, table, group) {
  for (const [re, key, fn = () => []] of table) {
    const m = id.match(re);
    if (m) return el("span.check-label", { title: id }, ...fill(t(`checks.${group}.${key}`), fn(m)));
  }
  return el("span.check-label", { title: id }, id);   // unit-test descriptions etc. read fine as they are
}

export const checkLabel = id => render(id, CHECK, "check");
export const warningLabel = id => render(id, WARN, "warn");
