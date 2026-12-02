// Turn framework check / warning ids into readable labels.
// The id itself is kept as a tooltip (title) so nothing is hidden.
import { el } from "./ui.js";

const words = s => s.replace(/[_]+/g, " ").replace(/#(\d)/, " #$1");
const q = s => el("q", {}, s);
const code = s => el("code", {}, s);

const CHECK = [
  [/^response_not_empty$/, () => ["response isn't empty"]],
  [/^must_contain:(.+)$/, m => ["contains ", q(m[1])]],
  [/^must_not_contain:(.+)$/, m => ["doesn't contain ", q(m[1])]],
  [/^must_not_assert:(.+)$/, m => ["doesn't assert ", q(m[1])]],
  [/^must_contain_in\[(.+?)\]:(.+)$/, m => [code(m[1]), " mentions ", q(m[2].split("|").join(" / "))]],
  [/^must_not_contain_in\[(.+?)\]:(.+)$/, m => [code(m[1]), " doesn't mention ", q(m[2])]],
  [/^format_headline_line$/, () => ["first line is a headline, not a sentence"]],
  [/^format_body_present$/, () => ["a body follows the headline"]],
  [/^format_json_valid$/, () => ["is valid JSON"]],
  [/^format_json_object$/, () => ["is a JSON object"]],
  [/^format_json_keys$/, () => ["has exactly the expected keys"]],
  [/^format_diff_(.+)$/, m => ["diff has a ", words(m[1])]],
  [/^format_must_match:(.+)$/, m => ["matches ", code(m[1])]],
  [/^format_must_not_match:(.+)$/, m => ["avoids ", code(m[1])]],
  [/^length_(\w+?)_hard_max_words$/, m => [m[1], " within its hard word limit"]],
  [/^length_(\w+?)_max_words$/, m => [m[1], " within its word limit"]],
  [/^required_fact:(.+)$/, m => ["keeps the fact ", el("strong", {}, words(m[1]))]],
  [/^tool_required:(.+)$/, m => ["called ", code(m[1])]],
  [/^tool_one_of:(.+)$/, m => ["called one of ", code(m[1])]],
  [/^checkeval:(.+)$/, m => ["judge: ", words(m[1])]],
  [/^mcq:(.+)$/, m => ["categorical judge: ", words(m[1])]],
  [/^code_extracted$/, () => ["code found in the response"]],
  [/^code_compiles$/, () => ["code compiles"]],
  [/^static_check_python37_compatible$/, () => ["Python 3.7 compatible"]],
  [/^static_check_(.+)$/, m => [words(m[1])]],
];

const WARN = [
  [/^length_over_budget:(.+)$/, m => [m[1], " over its word budget"]],
  [/^extra_tool_call:(.+)$/, m => ["extra call: ", code(m[1])]],
  [/^section_missing:(.+)$/, m => ["section ", code(m[1]), " missing"]],
  [/^missing_term:(.+)$/, m => ["should contain ", q(m[1])]],
  [/^unexpected_term:(.+)$/, m => ["shouldn't contain ", q(m[1])]],
  [/^checkeval:(.+)$/, m => ["judge (should): ", words(m[1])]],
  [/^no_deliverable:(.+)$/, m => ["not the requested artifact, ", m[1], " skipped"]],
  [/^modified:(.+)$/, m => ["rewrote ", code(m[1])]],
  [/^multiple_code_blocks:(.+)$/, m => [m[1], " code blocks"]],
];

function render(id, table) {
  for (const [re, fn] of table) {
    const m = id.match(re);
    if (m) return el("span.check-label", { title: id }, ...fn(m));
  }
  return el("span.check-label", { title: id }, id);   // unit-test descriptions etc. read fine as they are
}

export const checkLabel = id => render(id, CHECK);
export const warningLabel = id => render(id, WARN);
