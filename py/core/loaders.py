"""Site shim for core/loaders.py: only the loader the live evaluators use.

`TextRuleEvaluator` reads the agent's measures spec (section vocabulary and
enum fields). The real loader reads agents/<agent>/measures.yaml from the
repo; here the same file is shipped next to this package.
"""
from pathlib import Path

import yaml

from models import MeasuresSpec

ROOT = Path(__file__).resolve().parents[1]


def load_measures_spec(agent_name: str) -> MeasuresSpec | None:
    path = ROOT / "agents" / agent_name / "measures.yaml"
    if not path.exists():
        return None
    return MeasuresSpec(**(yaml.safe_load(path.read_text(encoding="utf-8")) or {}))
