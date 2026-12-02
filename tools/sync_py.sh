#!/usr/bin/env bash
# Copy the real framework code the browser playground runs (via Pyodide) from
# the thesis repo into py/. The copied files are NOT edited: the only files
# written here are the small shims in tools/py_shims/, which replace modules
# that pull in things a browser cannot run (litellm, file-system loaders).
#
#   tools/sync_py.sh [path/to/testing-conversational-agents]
#
# Re-run it whenever the evaluators change, then commit py/.
set -euo pipefail

SRC="${1:-$HOME/Documents/projects/testing-conversational-agents}"
HERE="$(cd "$(dirname "$0")" && pwd)"
DST="$HERE/../py"

[ -d "$SRC/evaluators" ] || { echo "not the thesis repo: $SRC" >&2; exit 1; }

rm -rf "$DST"
mkdir -p "$DST"

copy() { mkdir -p "$DST/$(dirname "$1")"; cp "$SRC/$1" "$DST/$1"; }

# pydantic models: the whole package (case + oracle specs + results)
for f in $(cd "$SRC" && find models -name '*.py' -not -path '*/__pycache__/*'); do copy "$f"; done

# evaluators that run live in the browser (deterministic, no subprocess / LLM)
for f in base assertions format_evaluator length_evaluator required_facts_evaluator \
         text_rule_evaluator tool_call_evaluator; do
  copy "evaluators/$f.py"
done

copy core/sections.py

# Incident Investigator's simulated world, so tool results are computed for real
copy agents/incident_investigator/world.py
copy agents/incident_investigator/tools.py
copy agents/incident_investigator/measures.yaml

# the cases the playgrounds use, and the world fixture of ii_001
copy agents/incident_investigator/cases/ii_001.yaml
copy agents/incident_investigator/cases/fixtures/single_cause.yaml
copy agents/prisma/cases/pr_802.yaml

# shims (written for the site, not copied)
cp -r "$HERE/py_shims/." "$DST/"

# provenance + the file list the worker loads
(cd "$SRC" && git log -1 --format='{"repo_commit":"%h","repo_date":"%cI"}' 2>/dev/null) > "$DST/SOURCE.json" || echo '{}' > "$DST/SOURCE.json"
(cd "$DST" && find . -type f \( -name '*.py' -o -name '*.yaml' \) | sed 's|^\./||' | sort \
  | python3 -c 'import json,sys; print(json.dumps({"files":[l.strip() for l in sys.stdin]}, indent=1))') > "$DST/manifest.json"

echo "synced $(jq '.files|length' "$DST/manifest.json" 2>/dev/null || wc -l < "$DST/manifest.json") files into py/"
