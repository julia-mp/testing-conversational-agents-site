"""Export the site's real-data JSON files from the thesis repo.

Run with the thesis repo's environment (it imports the framework's models and
matchers, so highlights use the exact same matching rule as the evaluators):

    ~/Documents/projects/testing-conversational-agents/.venv/bin/python \
        tools/export_data.py [--repo PATH]

Writes data/{hero,agents,anatomy,executions,evaluators,judges,agree,playground}.json.
`data/results.json` is NOT written here: tools/export_results.py writes it.

The editorial choices (which runs to show, where the diff marks go) are the
constants at the top of this file. Explanatory copy is not here: it lives in
js/i18n/en.js so it can be translated.
"""
from __future__ import annotations

import argparse
import collections
import json
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]

# ---------------------------------------------------------------- choices
# Hero: one Prisma case, the model as the changed variable.
HERO_CASE = "pr_802"
HERO_EXPERIMENT_FILE = "model_prisma_consolidated.jsonl"
HERO_A = ("pr_baseline_qwen38_27b", 1)
HERO_B = {
    "baseline": ("pr_baseline_qwen38_27b", 2),
    "regression": ("pr_baseline_gpt6_luna", 1),
    "drift": ("pr_baseline_haiku55", 1),
}
# soft-diff marks, located by substring in B's response. `gone` is text that A
# says and B dropped (shown struck through, before the mark).
HERO_MARKS = {
    "baseline": [],
    "regression": [
        {"n": 1, "find": "The association remained statistically significant after adjusting",
         "gone": "the association weakened after adjustment"},
    ],
    "drift": [
        {"n": 1, "find": "Ultra-Processed Food Intake Is Linked to Higher Depression Risk in Women"},
        {"n": 2, "find": "such as filled biscuits, soft drinks and ready meals,"},
        {"n": 3, "find": "(hazard ratio 1.26; 95% confidence interval 1.08 to 1.47)"},
        {"n": 4, "find": "The work was published in the peer-reviewed Brazilian Journal of Epidemiology and Mental Health"},
    ],
}

LEDGER_CASE = "lc_003"
LEDGER_FILE = "model_ledgercore_consolidated.jsonl"
RUNS = (1, 2, 3)  # every run of the case; run 1 opens first
LEDGER_RUNS = [("lc_baseline_gpt6_luna", r) for r in RUNS]

# the agents chapter shows each agent as designed: baseline prompt only
INCIDENT_CASE = "ii_001"
INCIDENT_RUN = ("model_incident", "ii_baseline_sonnet5", 1)  # run 1 also feeds the playground
INCIDENT_RUNS = [INCIDENT_RUN[:2] + (r,) for r in RUNS]

PRISMA_CASE = "pr_001"
PRISMA_RUN = ("model_prisma_consolidated.jsonl", "pr_baseline_sonnet5", 1)
PRISMA_RUNS = [PRISMA_RUN[:2] + (r,) for r in RUNS]

# each agent's case file shows exactly the case and run(s) on its card
CASE_FILES = [  # (agent, case, file, [(version, run), ...])
    ("ledgercore", LEDGER_CASE, LEDGER_FILE, LEDGER_RUNS),
    ("incident_investigator", INCIDENT_CASE, f"{INCIDENT_RUN[0]}_consolidated.jsonl", [r[1:] for r in INCIDENT_RUNS]),
    ("prisma", PRISMA_CASE, PRISMA_RUN[0], [r[1:] for r in PRISMA_RUNS]),
]

WALKTHROUGH = [  # (status label, agent, case, file, version, run)
    ("pass", "ledgercore", "lc_003", "model_ledgercore_consolidated.jsonl", "lc_baseline_sonnet5", 1),
    ("warn", "incident_investigator", "ii_001", "model_incident_consolidated.jsonl", "ii_baseline_sonnet5", 1),
    ("fail", "incident_investigator", "ii_001", "model_incident_consolidated.jsonl", "ii_baseline_gpt6_luna", 2),
]

JUDGE_EXAMPLE = ("prompt_prisma_consolidated.jsonl", "pr_001", "pr_brevity_pass_sonnet5", 3)

AGREE_ITEMS = [  # (item_id, criterion) from the prisma validation half
    ("f17a2b67f0", "core_headline_supported_by_body"),
    ("02250fc1dd", "core_plain_language"),            # a different question: people split on jargon
    ("28f012e93a", "core_attributed_not_asserted"),
]

# Calibration verdicts (CLAUDE.md, "Validation result", 2026-11-07).
# Annotation sets: responses per half (thesis, cap4_secao3.tex, tab:calib-conjunto); five annotators each.
CALIB_SETS = {"ledgercore": [47, 47], "incident_investigator": [44, 44], "prisma": [57, 57]}
CALIB_ANNOTATORS = 5

JUDGE_STATUS = {
    "incident_investigator": {"checkeval": "trusted", "mcq": "trusted"},
    "prisma": {"checkeval": "trusted", "mcq": "exploratory"},
    "ledgercore": {"checkeval": "not_assessable", "mcq": "exploratory"},
}

AGENTS = ["ledgercore", "incident_investigator", "prisma"]
MODEL_NAMES = {
    "sonnet5": "Sonnet 5", "haiku55": "Haiku 5.5", "gpt6_sol": "GPT-6 Sol",
    "gpt6_luna": "GPT-6 Luna", "qwen38_a95b": "Qwen3.8 A95B", "qwen38_27b": "Qwen3.8 27B",
}

# evaluator class -> (oracle block, kind). kind: deterministic | judge
EVALUATORS = [
    ("TextRuleEvaluator", "text_rules", "deterministic"),
    ("FormatEvaluator", "format", "deterministic"),
    ("LengthEvaluator", "length", "deterministic"),
    ("RequiredFactsEvaluator", "required_facts", "deterministic"),
    ("CodeEvaluator", "unit_tests", "deterministic"),
    ("StaticCheckEvaluator", "static_checks", "deterministic"),
    ("PreservationEvaluator", "preserve", "deterministic"),
    ("ToolCallEvaluator", "expected_tool_calls", "deterministic"),
    ("CheckEvalJudge", "llm_judges.checkeval", "judge"),
    ("MCQJudge", "llm_judges.mcq", "judge"),
]
# which evaluator produced a warning, from its prefix
WARNING_OWNER = [
    ("length_over_budget:", "LengthEvaluator"), ("no_deliverable:length", "LengthEvaluator"),
    ("no_deliverable:required_facts", "RequiredFactsEvaluator"),
    ("no_deliverable:unit_tests", "CodeEvaluator"), ("multiple_code_blocks:", "CodeEvaluator"),
    ("no_deliverable:static_checks", "StaticCheckEvaluator"), ("record_class_pattern:", "StaticCheckEvaluator"),
    ("modified:", "PreservationEvaluator"), ("extra_tool_call:", "ToolCallEvaluator"),
    ("missing_term:", "TextRuleEvaluator"), ("unexpected_term:", "TextRuleEvaluator"),
    ("section_missing:", "TextRuleEvaluator"),
    ("checkeval:", "CheckEvalJudge"), ("no_deliverable:checkeval", "CheckEvalJudge"),
    ("mcq:", "MCQJudge"), ("no_deliverable:mcq", "MCQJudge"),
]


# ---------------------------------------------------------------- helpers
def model_label(version: str) -> str:
    for tag, name in MODEL_NAMES.items():
        if version.endswith("_" + tag):
            return name
    return version


def prompt_label(version: str) -> str:
    parts = version.split("_", 1)[1]
    for tag in MODEL_NAMES:
        parts = parts.removesuffix("_" + tag)
    return parts


def warning_owner(w: str) -> str:
    for prefix, owner in WARNING_OWNER:
        if w.startswith(prefix):
            return owner
    return "?"


class Repo:
    def __init__(self, root: Path):
        self.root = root
        sys.path.insert(0, str(root))
        self._processed: dict[str, list[dict]] = {}

    def processed(self, fname: str) -> list[dict]:
        if fname not in self._processed:
            path = self.root / "storage" / "processed" / fname
            self._processed[fname] = [json.loads(l) for l in path.open(encoding="utf-8")]
        return self._processed[fname]

    def record(self, fname: str, case: str, version: str, run: int) -> dict:
        for r in self.processed(fname):
            if r["case_id"] == case and r["version"] == version and r["run_number"] == run:
                return r
        raise KeyError((fname, case, version, run))

    def raw(self, experiment_prefix: str, case: str, version: str, run: int) -> dict:
        for path in sorted((self.root / "storage" / "raw").glob(f"{experiment_prefix}_*.jsonl")):
            for line in path.open(encoding="utf-8"):
                r = json.loads(line)
                if r["case_id"] == case and r["version"] == version and r["run_number"] == run:
                    return r
        raise KeyError((experiment_prefix, case, version, run))

    def case_path(self, agent: str, case: str) -> Path:
        return self.root / "agents" / agent / "cases" / f"{case}.yaml"

    def case(self, agent: str, case: str):
        import yaml
        from models import Case
        return Case(agent=agent, **yaml.safe_load(self.case_path(agent, case).read_text(encoding="utf-8")))

    def all_cases(self) -> dict[str, list]:
        from core.loaders import load_test_cases
        return {a: load_test_cases(a) for a in AGENTS}


def evaluator_view(rec: dict, case) -> list[dict]:
    """Per-evaluator checks + warnings for one stored execution, in gallery order."""
    warnings_by = collections.defaultdict(list)
    for w in rec.get("warnings", []):
        warnings_by[warning_owner(w)].append(w)
    out = []
    for cls, block, kind in EVALUATORS:
        checks = rec.get("evaluator_checks", {}).get(cls)
        ws = warnings_by.get(cls, [])
        if checks is None and not ws:
            continue
        out.append({"evaluator": cls, "block": block, "kind": kind,
                    "checks": checks or {}, "warnings": ws})
    return out


def judge_reasons(rec: dict) -> dict:
    """criterion id -> {passed, reason} from the stored judge details."""
    out = {}
    jd = rec.get("judge_details", {})
    for c in jd.get("checkeval", {}).get("criteria", []):
        out[f"checkeval:{c['id']}"] = {"passed": c.get("passed"), "reason": c.get("reason", "")}
    for q in jd.get("mcq", {}).get("questions", []):
        out[f"mcq:{q['id']}"] = {"passed": q.get("passed"), "reason": q.get("reason", ""),
                                 "chosen": q.get("chosen"), "min_acceptable": q.get("min_acceptable")}
    return out


def judge_answers(rec: dict, evaluator: str) -> list[dict] | None:
    """All of one judge's questions for a run: id, must/should, yes/no, reason."""
    jd = rec.get("judge_details", {})
    if evaluator == "CheckEvalJudge":
        return [{"id": f"checkeval:{c['id']}", "must": bool(c.get("gating")), "passed": c.get("passed"),
                 "reason": c.get("reason", "")} for c in jd.get("checkeval", {}).get("criteria", [])]
    if evaluator == "MCQJudge":
        return [{"id": f"mcq:{q['id']}", "must": None, "passed": q.get("passed"), "reason": q.get("reason", ""),
                 "chosen": q.get("chosen"), "min_acceptable": q.get("min_acceptable")}
                for q in jd.get("mcq", {}).get("questions", [])]
    return None


def run_meta(rec: dict) -> dict:
    return {"experiment": rec["experiment"], "case_id": rec["case_id"], "version": rec["version"],
            "model": model_label(rec["version"]), "prompt": prompt_label(rec["version"]),
            "run": rec["run_number"], "status": rec["status"]}


def fact_spans(text: str, case) -> list[dict]:
    """Where each required fact is found, using the framework's own matcher."""
    from evaluators.assertions import flatten, needle
    spans = []
    if not case.required_facts:
        return spans
    for fact in case.required_facts.facts:
        hit = None
        for alt in fact.any_of:
            # the evaluator matches on whitespace-flattened lowercase text; map back
            m = needle(alt).search(text.lower())
            if m:
                hit = {"fact": fact.name, "alt": alt, "start": m.start(), "end": m.end()}
                break
            if needle(alt).search(flatten(text)):
                hit = {"fact": fact.name, "alt": alt, "start": None, "end": None}
                break
        spans.append(hit or {"fact": fact.name, "alt": None, "start": None, "end": None})
    return spans


def check_spans(text: str, case) -> list[dict]:
    """check id -> where in the text it is satisfied (required facts, must_contain terms)."""
    spans = [{"check": f"required_fact:{f['fact']}", "start": f["start"], "end": f["end"]}
             for f in fact_spans(text, case) if f["start"] is not None]
    for term in (case.text_rules.must_contain if case.text_rules else []) or []:
        i = text.find(term)
        if i >= 0:
            spans.append({"check": f"must_contain:{term}", "start": i, "end": i + len(term)})
    return spans


def headline_body_words(text: str) -> dict:
    from core.sections import count_words
    stripped = text.strip()
    headline, _, body = stripped.partition("\n")
    return {"headline": count_words(headline), "body": count_words(body.strip())}


def display_yaml(path: Path, fold=("input", "reference_response", "description", "code_context", "fixture_sql")) -> dict:
    """The case file as shown on the page: long scalar blocks folded, and the
    line range of every top-level key (so hovering a block can find it)."""
    lines = path.read_text(encoding="utf-8").splitlines()
    out, blocks = [], {}
    i = 0
    key_re = re.compile(r"^([a-z_]+):(.*)$")
    current = None
    while i < len(lines):
        line = lines[i]
        m = key_re.match(line)
        if m:
            key, rest = m.group(1), m.group(2)
            current = key
            blocks[key] = [len(out), len(out)]
            if key in fold:
                j = i + 1
                body = []
                while j < len(lines) and (lines[j].startswith(" ") or not lines[j].strip()):
                    body.append(lines[j]); j += 1
                words = len(" ".join([rest] + body).split())
                if rest.strip() and not rest.strip() in ("|", ">-", ">", "|-"):
                    out.append(line if len(line) < 90 else line[:86] + " …")
                else:
                    first = next((b.strip() for b in body if b.strip()), "")
                    out.append(f"{key}:{rest}")
                    out.append("  " + (first[:72] + " …" if len(first) > 72 else first))
                    out.append(f"  # … {words} words folded")
                blocks[key][1] = len(out) - 1
                i = j
                continue
            out.append(line)
        else:
            out.append(line)
            if current and line.strip():
                blocks[current][1] = len(out) - 1
        i += 1
    # llm_judges children, so checkeval and mcq can light up separately
    if "llm_judges" in blocks:
        s, e = blocks["llm_judges"]
        sub = None
        for k in range(s + 1, e + 1):
            m = re.match(r"^  (checkeval|mcq):", out[k])
            if m:
                sub = m.group(1); blocks[f"llm_judges.{sub}"] = [k, k]
            elif sub and out[k].startswith("    "):
                blocks[f"llm_judges.{sub}"][1] = k
    return {"text": "\n".join(out), "blocks": blocks}


def write(name: str, data) -> None:
    path = SITE / "data" / f"{name}.json"
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"  wrote data/{name}.json ({path.stat().st_size // 1024} KB)")


def source(repo: Repo, *what: str) -> dict:
    import subprocess
    try:
        commit = subprocess.run(["git", "-C", str(repo.root), "log", "-1", "--format=%h"],
                                capture_output=True, text=True).stdout.strip()
    except OSError:
        commit = ""
    return {"_mock": False, "_source": list(what), "_repo_commit": commit}


# ---------------------------------------------------------------- exports
def export_hero(repo: Repo):
    case = repo.case("prisma", HERO_CASE)
    def side(version, run):
        rec = repo.record(HERO_EXPERIMENT_FILE, HERO_CASE, version, run)
        return {**run_meta(rec), "response": rec["response"].strip(),
                "words": headline_body_words(rec["response"]),
                "evaluators": evaluator_view(rec, case), "warnings": rec["warnings"]}
    a = side(*HERO_A)
    # the hero's opening example: where in A's text each check looks, and why the judges said yes
    rec_a = repo.record(HERO_EXPERIMENT_FILE, HERO_CASE, *HERO_A)
    a["spans"] = check_spans(a["response"], case)
    reasons = judge_reasons(rec_a)
    for e in a["evaluators"]:
        e["reasons"] = {k: reasons[k] for k in list(e["checks"]) + e["warnings"] if k in reasons}
    b = {}
    for key, (version, run) in HERO_B.items():
        b[key] = {**side(version, run), "marks": HERO_MARKS[key]}
        for m in HERO_MARKS[key]:
            assert m["find"] in b[key]["response"], (key, m["find"])
    first = case.input.strip().split("\n")[0]
    # same model, same prompt, three runs: for the "why exact match fails" section
    same = []
    for run in (1, 2, 3):
        rec = repo.record(HERO_EXPERIMENT_FILE, HERO_CASE, HERO_A[0], run)
        body = rec["response"].strip().partition("\n")[2].strip()
        same.append({"run": run, "status": rec["status"], "first_sentence": re.split(r"(?<=[.!?])\s", body, maxsplit=1)[0]})
    write("hero", {**source(repo, f"storage/processed/{HERO_EXPERIMENT_FILE}", f"agents/prisma/cases/{HERO_CASE}.yaml"),
                   "agent": "prisma", "case_id": HERO_CASE,
                   "input_first_line": first, "input_words": len(case.input.split()),
                   "input": case.input.strip(),
                   "length": case.length.model_dump(mode="json"),
                   "a": a, "b": b, "same_model_runs": {"model": model_label(HERO_A[0]), "runs": same}})


def export_agents(repo: Repo):
    # LedgerCore
    lc_case = repo.case("ledgercore", LEDGER_CASE)
    lc_runs = []
    for version, run in LEDGER_RUNS:
        rec = repo.record(LEDGER_FILE, LEDGER_CASE, version, run)
        code = re.search(r"```python\n(.*?)```", rec["response"], re.S)
        code_checks = rec["evaluator_checks"].get("CodeEvaluator", {})
        lc_runs.append({**run_meta(rec), "code": code.group(1).strip() if code else rec["response"],
                        "tests": [{"description": t.description, "assertion": t.assertion,
                                   "passed": code_checks.get(t.description)} for t in lc_case.unit_tests],
                        "static": rec["evaluator_checks"].get("StaticCheckEvaluator", {})})
    ledger = {"case_id": LEDGER_CASE, "input": lc_case.input.strip(), "runs": lc_runs}

    # Incident Investigator: the real trace of each run, results included
    ii_case = repo.case("incident_investigator", INCIDENT_CASE)
    from core.sections import split_sections
    from models import ToolCall
    from evaluators.tool_call_evaluator import _match_required
    ii_runs = []
    for exp, version, run in INCIDENT_RUNS:
        raw = repo.raw(exp, INCIDENT_CASE, version, run)
        proc = repo.record(f"{exp}_consolidated.jsonl", INCIDENT_CASE, version, run)
        sections = split_sections(proc["response"])
        tcs = [ToolCall(name=c["name"], arguments=c["arguments"], result=c["result"], index=i)
               for i, c in enumerate(raw["tool_calls"])]
        ii_runs.append({**run_meta(proc),
                        "required_call_indices": sorted(set(_match_required(ii_case.expected_tool_calls.required, tcs).values())),
                        "trace": [{"name": c["name"], "arguments": c["arguments"], "result": c["result"]} for c in raw["tool_calls"]],
                        "checks": proc["evaluator_checks"].get("ToolCallEvaluator", {}),
                        "warnings": [w for w in proc["warnings"] if w.startswith("extra_tool_call")],
                        "answer": {k: sections.get(k, "").strip() for k in ("summary", "root_cause", "confidence")}})
    incident = {"case_id": INCIDENT_CASE, "input": ii_case.input.strip(), "runs": ii_runs}

    # Prisma
    pr_case = repo.case("prisma", PRISMA_CASE)
    pr_runs = []
    for fname, version, run in PRISMA_RUNS:
        rec = repo.record(fname, PRISMA_CASE, version, run)
        text = rec["response"].strip()
        pr_runs.append({**run_meta(rec), "response": text, "words": headline_body_words(text),
                        "facts": fact_spans(text, pr_case),
                        "checks": rec["evaluator_checks"].get("RequiredFactsEvaluator", {})})
    prisma = {"case_id": PRISMA_CASE, "input_first_line": pr_case.input.strip().split("\n")[0],
              "length": pr_case.length.model_dump(mode="json"), "runs": pr_runs}
    # the tools the investigator can call, exactly as the model sees them
    from agents.incident_investigator.tools import TOOL_SCHEMAS
    incident["tools"] = [{"name": f["name"], "description": f["description"],
                          "params": [{"name": k, "required": k in f["parameters"].get("required", [])}
                                     for k in f["parameters"].get("properties", {})]}
                         for f in (s["function"] for s in TOOL_SCHEMAS)]
    import yaml
    for agent, d in (("ledgercore", ledger), ("incident_investigator", incident), ("prisma", prisma)):
        d["prompt"] = yaml.safe_load((repo.root / "agents" / agent / "prompts" / "baseline.yaml")
                                     .read_text(encoding="utf-8"))["system_prompt"].strip()
    write("agents", {**source(repo, "storage/processed/*", "storage/raw/*", "agents/*/cases/*.yaml",
                              "agents/*/prompts/baseline.yaml"),
                     "ledgercore": ledger, "incident_investigator": incident, "prisma": prisma})


def export_anatomy(repo: Repo):
    items = []
    for agent, case_id, fname, runs in CASE_FILES:
        case = repo.case(agent, case_id)
        views = []
        for version, run in runs:
            rec = repo.record(fname, case_id, version, run)
            reasons = judge_reasons(rec)
            evs = evaluator_view(rec, case)
            for e in evs:
                e["reasons"] = {k: reasons[k] for k in list(e["checks"]) + e["warnings"] if k in reasons}
                # every judge question with its answer: a "should" that passes leaves no check or warning
                e["answers"] = judge_answers(rec, e["evaluator"])
            views.append({"execution": run_meta(rec), "evaluators": evs})
        items.append({"agent": agent, "case_id": case_id, "yaml": display_yaml(repo.case_path(agent, case_id)),
                      "runs": views})
    write("anatomy", {**source(repo, "agents/*/cases/*.yaml", "storage/processed/*"), "cases": items})


def export_executions(repo: Repo):
    items = []
    for label, agent, case_id, fname, version, run in WALKTHROUGH:
        case = repo.case(agent, case_id)
        rec = repo.record(fname, case_id, version, run)
        assert rec["status"] == label, (label, rec["status"])
        reasons = judge_reasons(rec)
        evs = evaluator_view(rec, case)
        for e in evs:
            e["reasons"] = {k: reasons[k] for k in list(e["checks"]) + e["warnings"] if k in reasons}
        items.append({"label": label, "agent": agent, **run_meta(rec), "response": rec["response"].strip(),
                      "evaluators": evs, "error": None, "_mock": False})
    # error: illustrative. The real error runs are pilot runs (renamed evaluators,
    # provider messages not fit to publish), so this one is built from the pass
    # run above with the judge call failing, and marked as mock.
    base = next(i for i in items if i["label"] == "pass")
    err = json.loads(json.dumps(base))
    err.update({"label": "error", "status": "error", "_mock": True,
                "error": "CheckEvalJudge: the judge call failed (rate limit)"})
    err["evaluators"] = [e for e in err["evaluators"] if e["evaluator"] != "MCQJudge"]
    for e in err["evaluators"]:
        if e["evaluator"] == "CheckEvalJudge":
            e.update({"checks": {}, "warnings": [], "reasons": {}, "error": err["error"]})
    items.append(err)
    write("executions", {**source(repo, "storage/processed/model_*_consolidated.jsonl"), "executions": items})


def export_evaluators(repo: Repo):
    cases = repo.all_cases()
    matrix = {}
    for cls, block, kind in EVALUATORS:
        row = {}
        for agent, cs in cases.items():
            n = 0
            for c in cs:
                if block.startswith("llm_judges."):
                    spec = c.llm_judges and getattr(c.llm_judges, block.split(".")[1], None)
                    n += bool(spec)
                else:
                    n += bool(getattr(c, block))
            row[agent] = n
        matrix[cls] = row
    write("evaluators", {**source(repo, "evaluators/*", "agents/*/cases/*.yaml"),
                         "n_cases": {a: len(cs) for a, cs in cases.items()},
                         "evaluators": [{"id": cls, "block": block, "kind": kind,
                                         "gates": cls not in ("PreservationEvaluator",),
                                         "warns": cls not in ("FormatEvaluator",),
                                         "cases_per_agent": matrix[cls]} for cls, block, kind in EVALUATORS]})


def export_judges(repo: Repo):
    import yaml
    fname, case_id, version, run = JUDGE_EXAMPLE
    rec = repo.record(fname, case_id, version, run)
    catalog = yaml.safe_load((repo.root / "agents/prisma/judges.yaml").read_text(encoding="utf-8"))
    texts = {c["id"]: " ".join(c["text"].split()) for c in catalog["checkeval"]}
    case = repo.case("prisma", case_id)
    must = case.llm_judges.checkeval.must
    criteria = []
    for c in rec["judge_details"]["checkeval"]["criteria"]:
        criteria.append({"id": c["id"], "question": texts.get(c["id"], ""), "gating": c["gating"],
                         "passed": c["passed"], "reason": c.get("reason", "")})
    write("judges", {**source(repo, "CLAUDE.md (calibration result 2026-11-07)", f"storage/processed/{fname}"),
                     "judge_model": rec["judge_details"]["checkeval"].get("judge_model"),
                     "status": JUDGE_STATUS,
                     "sets": CALIB_SETS, "annotators": CALIB_ANNOTATORS,
                     "example": {"agent": "prisma", **run_meta(rec), "response": rec["response"].strip(),
                                 "input_first_line": case.input.strip().split("\n")[0], "criteria": criteria}})


def export_agree(repo: Repo):
    import yaml
    ls = repo.root / "storage" / "label_studio" / "prisma"
    key = {json.loads(l)["item_id"]: json.loads(l) for l in (ls / "key.jsonl").open(encoding="utf-8")}
    tasks = {t["data"]["item_id"]: t["data"] for t in json.loads((ls / "tasks.json").read_text(encoding="utf-8"))}
    counts = collections.defaultdict(collections.Counter)
    for line in (ls / "annotations.jsonl").open(encoding="utf-8"):
        a = json.loads(line)
        counts[(a["item_id"], a["criterion"])]["yes" if a["label"] is True else "no"] += 1
    judge = {}
    for line in (repo.root / "storage/processed/calib_prisma_judge_low_validation.jsonl").open(encoding="utf-8"):
        r = json.loads(line)
        for c in r["judge_details"].get("checkeval", {}).get("criteria", []):
            judge[(r["case_id"], r["version"], r["run_number"], c["id"])] = (c["passed"], c.get("reason", ""))
    catalog = yaml.safe_load((repo.root / "agents/prisma/judges.yaml").read_text(encoding="utf-8"))
    texts = {c["id"]: " ".join(c["text"].split()) for c in catalog["checkeval"]}
    items = []
    for item_id, crit in AGREE_ITEMS:
        k = key[item_id]
        assert k["split"] == "validation"
        verdict, reason = judge[(k["case_id"], k["version"], k["run_number"], crit)]
        c = counts[(item_id, crit)]
        items.append({"case_id": k["case_id"], "criterion": crit, "question": texts[crit],
                      "response": tasks[item_id]["response"].strip(),
                      "humans": {"yes": c["yes"], "no": c["no"]},  # aggregates only, no identities
                      "judge": {"answer": "yes" if verdict else "no", "reason": reason}})
    write("agree", {**source(repo, "storage/label_studio/prisma (aggregated)", "storage/processed/calib_prisma_judge_low_validation.jsonl"),
                    "split": "validation", "items": items})


def export_playground(repo: Repo):
    """Starting states for the two playgrounds. The verdicts are NOT stored:
    the browser computes them with the real evaluators."""
    traces = {}
    minimal = [
        {"name": "query_metrics", "arguments": {"service": "checkout"}},
        {"name": "search_logs", "arguments": {"service": "checkout"}},
        {"name": "get_deployments", "arguments": {"service": ["checkout"]}},
        {"name": "query_metrics", "arguments": {"service": "payments-svc"}},
    ]
    traces["minimal"] = {"calls": minimal}
    exp, version, run = INCIDENT_RUN
    raw = repo.raw(exp, INCIDENT_CASE, version, run)
    traces["real"] = {**{"version": version, "model": model_label(version), "prompt": prompt_label(version), "run": run},
                      "calls": [{"name": c["name"], "arguments": c["arguments"]} for c in raw["tool_calls"]]}
    hero = repo.record(HERO_EXPERIMENT_FILE, HERO_CASE, *HERO_B["regression"])
    write("playground", {**source(repo, "storage/raw/*", "storage/processed/*"),
                         "trace": {"case_id": INCIDENT_CASE, "presets": traces,
                                   "services": ["checkout", "payments-svc"],
                                   "tools": ["query_metrics", "search_logs", "get_deployments",
                                             "get_service_dependencies", "list_incidents", "get_incident"]},
                         "text": {"case_id": HERO_CASE, "start": {**run_meta(hero), "response": hero["response"].strip()}}})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=str(Path.home() / "Documents/projects/testing-conversational-agents"))
    repo = Repo(Path(ap.parse_args().repo).resolve())
    for fn in (export_hero, export_agents, export_anatomy, export_executions,
               export_evaluators, export_judges, export_agree, export_playground):
        fn(repo)


if __name__ == "__main__":
    main()
