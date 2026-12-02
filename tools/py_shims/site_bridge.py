"""Glue between the page and the real framework code (site-only file).

Everything that decides a verdict is the thesis code, unchanged: the case
models, the evaluators, and the Incident Investigator's simulated tools. This
module only loads the cases, calls the evaluators, and folds their results
with the same precedence as `core/runner.py::evaluate_execution`
(fail > error > warn > pass).
"""
import json
from pathlib import Path

import yaml

from models import Case, ToolCall
from evaluators.format_evaluator import FormatEvaluator
from evaluators.length_evaluator import LengthEvaluator
from evaluators.required_facts_evaluator import RequiredFactsEvaluator
from evaluators.text_rule_evaluator import TextRuleEvaluator
from evaluators.tool_call_evaluator import ToolCallEvaluator
from agents.incident_investigator.tools import IncidentInvestigatorToolset

ROOT = Path(__file__).resolve().parent


def _load_case(agent: str, case_id: str) -> Case:
    path = ROOT / "agents" / agent / "cases" / f"{case_id}.yaml"
    return Case(agent=agent, **yaml.safe_load(path.read_text(encoding="utf-8")))


TRACE_CASE = _load_case("incident_investigator", "ii_001")
TEXT_CASE = _load_case("prisma", "pr_802")
FIXTURE = ROOT / "agents" / "incident_investigator" / "cases" / "fixtures" / TRACE_CASE.fixture_file

TEXT_EVALUATORS = [TextRuleEvaluator(), FormatEvaluator(), LengthEvaluator(), RequiredFactsEvaluator()]
TRACE_EVALUATORS = [ToolCallEvaluator()]


def _fold(evaluators, response, case, tool_calls=None) -> dict:
    """Run every evaluator the case selects; same precedence as the runner."""
    per_evaluator = []
    checks, warnings, errors = {}, [], []
    for ev in evaluators:
        name = type(ev).__name__
        if not ev.should_run(case):
            per_evaluator.append({"evaluator": name, "ran": False})
            continue
        try:
            r = ev.evaluate(response=response, test_case=case, tool_calls=tool_calls)
        except Exception as exc:  # an evaluator crash is an `error`, like a judge failure
            errors.append(f"{name}: {exc}")
            per_evaluator.append({"evaluator": name, "ran": True, "error": str(exc)})
            continue
        checks.update(r.checks)
        warnings.extend(r.warnings)
        if r.error:
            errors.append(f"{name}: {r.error}")
        per_evaluator.append({
            "evaluator": name, "ran": True, "passed": r.passed,
            "checks": r.checks, "warnings": r.warnings, "error": r.error,
        })
    if not all(checks.values()):
        status = "fail"
    elif errors:
        status = "error"
    elif warnings:
        status = "warn"
    else:
        status = "pass"
    return {"status": status, "evaluators": per_evaluator, "warnings": warnings, "errors": errors}


def eval_trace(calls_json: str) -> str:
    """Replay a list of {name, arguments} against the ii_001 world, then judge it."""
    calls = json.loads(calls_json)
    tools = IncidentInvestigatorToolset.from_fixture(FIXTURE)
    tool_calls = []
    for i, c in enumerate(calls):
        result = tools.dispatch(c["name"], c.get("arguments") or {})
        tool_calls.append(ToolCall(name=c["name"], arguments=c.get("arguments") or {}, result=result, index=i))
    out = _fold(TRACE_EVALUATORS, "", TRACE_CASE, tool_calls)
    out["results"] = [tc.result for tc in tool_calls]
    # which calls the evaluator's own matcher used for a requirement (the rest are extras)
    from evaluators.tool_call_evaluator import _match_required
    out["required_indices"] = sorted(set(_match_required(TRACE_CASE.expected_tool_calls.required, tool_calls).values()))
    return json.dumps(out)


def eval_text(text: str) -> str:
    """Run the deterministic Prisma evaluators of pr_802 on an edited brief."""
    from core.sections import count_words
    out = _fold(TEXT_EVALUATORS, text, TEXT_CASE)
    stripped = text.strip()
    headline, _, body = stripped.partition("\n")
    out["words"] = {"headline": count_words(headline), "body": count_words(body.strip())}
    return json.dumps(out)


def case_specs() -> str:
    """The two cases as plain dicts, for the page to show what is being checked."""
    return json.dumps({
        "trace": TRACE_CASE.model_dump(mode="json", exclude_none=True),
        "text": TEXT_CASE.model_dump(mode="json", exclude_none=True),
    })
