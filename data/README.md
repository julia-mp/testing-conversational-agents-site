# data/

Every file the page reads lives here, and `js/data.js` is the only module that
loads them. Each file carries a provenance header:

- `"_mock": false` + `"_source"`: real data, exported by `tools/export_data.py`
  from the thesis repo (`_repo_commit` says which commit).
- `"_mock": true`: placeholder. The page shows a visible **placeholder data**
  label wherever a mock file (or a mock item inside a real file) is used, so a
  mock can't ship unnoticed.

| file | status | what |
|---|---|---|
| hero.json | real, **unused** | pr_802: one baseline run, three version-B runs, soft-diff marks (the page now opens with a made-up example) |
| agents.json | real | one case per agent (lc_003, ii_001 trace, pr_001 brief), all three runs |
| anatomy.json | real | three case files + the per-evaluator result on each of their three runs |
| executions.json | real, **unused** | walkthrough runs; the `error` item is illustrative (`_mock: true`) |
| evaluators.json | real | evaluator list + how many cases per agent declare each oracle block |
| judges.json | real | judge calibration status + one checkeval verdict |
| agree.json | real | three validation items; human answers are aggregate counts only |
| playground.json | real, **unused** | starting traces / brief for the live playgrounds (playground cut) |
| results.json | real | main experiment results, from `tools/export_results.py` (see `docs/results-site-adaptation.md`) |
| story (no file) | made-up | the support-bot example in chapters 1-3 lives in `js/i18n/en.js` and `pt.js` → `story` |

## Regenerating

```bash
~/Documents/projects/testing-conversational-agents/.venv/bin/python tools/export_data.py
python3 tools/export_results.py
```

## results.json

Shape and presentation rules: `docs/results-site-adaptation.md`.
